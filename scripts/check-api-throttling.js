"use strict";

// serverless.yml・SAMテンプレートの公開ルート（認可の無いAPI Gatewayのルート）に、
// スロットリングの設定があるかを検査する（issue #2612）。標準値と設定例は、
// docs/backend/api-data/public-endpoint-throttling-pattern.md。
//
// 公開ルート: authorizer（SAMはAuth.Authorizer・DefaultAuthorizer）の無いルート。
// OPTIONSは対象外。APIキー（private: true）は認証ではないため、対象に含める。
//
// 設定ありとみなすもの（rateとburstの両方が正の数。!Refや${...}は、設定ありとみなす）:
//   - SAMのHTTP API: DefaultRouteSettings、またはRouteSettings（Globals.HttpApiを含む）
//   - SAMのREST API: MethodSettings（Globals.Apiを含む）
//   - OSLS: serverless-api-gateway-throttlingプラグインと、custom.apiGatewayThrottling
//   - OSLSのHTTP API: resources（extensionsを含む）のHttpApiStage
//   - OSLSのprivate: trueのルート: usagePlan.throttle
//
// 除外（理由つき）: SAMは関数のMetadata.DevStandardsThrottlingExempt、serverless.ymlは
// custom.devStandardsThrottlingExemptの「関数名」か「METHOD /path」へ、理由を書く。
// 理由の無い除外は、違反として扱う。
//
// 検査しないもの: Lambdaの関数URL、DefinitionBodyで定義したAPI、別ファイルへ分割したfunctions。
//
// 使い方: node check-api-throttling.js <warn|fail> <ファイル>...
// js-yamlは呼び出し側が用意する（NODE_PATHで解決する）。

const fs = require("node:fs");
const { buildSchema } = require("./check-dynamodb-protection.js");

const PLUGIN_NAME = "serverless-api-gateway-throttling";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const asObject = (v) => (isObject(v) ? v : {});
const asArray = (v) => (Array.isArray(v) ? v : []);

// 上限値として有効か。組み込み関数と変数は、解決できないため、設定ありとみなす
function isLimit(value) {
  if (isObject(value)) return true;
  if (typeof value === "string" && value.includes("${")) return true;
  return Number(value) > 0;
}

const hasBoth = (settings, rateKey, burstKey) => isLimit(settings?.[rateKey]) && isLimit(settings?.[burstKey]);
const hasCfnLimits = (settings) => hasBoth(settings, "ThrottlingRateLimit", "ThrottlingBurstLimit");

const normalizePath = (path) => `/${String(path ?? "").replaceAll("~1", "/")}`.replaceAll(/\/{2,}/g, "/");
const routeKey = (route) => (route.path === "*" ? "*" : `${route.method} ${route.path}`);

// "POST path"の文字列と、{ method, path }の両方を、同じ形にする
function parseEvent(event) {
  if (typeof event === "string") {
    const [method, path] = event.trim().split(/\s+/);
    if (path === undefined) return { method: "ANY", path: "*", options: {} };
    return { method: method.toUpperCase(), path: normalizePath(path), options: {} };
  }
  const options = asObject(event);
  return { method: String(options.method ?? "ANY").toUpperCase(), path: normalizePath(options.path), options };
}

// ---- serverless.yml（OSLS） ----

function usesPlugin(doc) {
  const plugins = Array.isArray(doc.plugins) ? doc.plugins : asArray(doc.plugins?.modules);
  return plugins.includes(PLUGIN_NAME);
}

// プラグインは、custom.apiGatewayThrottlingが無いと、何も適用しない
function pluginThrottles(doc, route) {
  const global = doc.custom?.apiGatewayThrottling;
  const own = asObject(route.options.throttling);
  if (!usesPlugin(doc) || !isObject(global) || own.disabled === true) return false;
  const merged = { ...global, ...own };
  return hasBoth(merged, "maxRequestsPerSecond", "maxConcurrentRequests");
}

function httpApiStageThrottles(doc, route) {
  const resources = asObject(doc.resources);
  return [resources.Resources, resources.extensions].some((group) => {
    const props = group?.HttpApiStage?.Properties;
    const own = asObject(props?.RouteSettings?.[routeKey(route)]);
    return hasCfnLimits({ ...asObject(props?.DefaultRouteSettings), ...own });
  });
}

function usagePlanThrottles(doc, route) {
  const isPrivate = route.options.private === true;
  const plan = doc.provider?.apiGateway?.usagePlan ?? doc.provider?.usagePlan;
  return isPrivate && hasBoth(plan?.throttle, "rateLimit", "burstLimit");
}

function serverlessExemption(doc, route) {
  const list = asObject(doc.custom?.devStandardsThrottlingExempt);
  return list[route.fn] ?? list[routeKey(route)];
}

function serverlessRoute(doc, fn, type, event) {
  const route = { ...parseEvent(event), fn };
  if (route.method === "OPTIONS" || route.options.authorizer !== undefined) return null;
  const native = type === "httpApi" ? httpApiStageThrottles(doc, route) : usagePlanThrottles(doc, route);
  return { ...route, throttled: native || pluginThrottles(doc, route), exemption: serverlessExemption(doc, route) };
}

// functionsは、マッピングか、マッピングと${file(...)}の配列で書ける
function serverlessFunctions(doc) {
  const list = Array.isArray(doc.functions) ? doc.functions : [doc.functions];
  const functions = Object.assign({}, ...list.filter(isObject));
  return { functions, unresolved: list.filter((f) => typeof f === "string").length };
}

function serverlessRoutes(doc) {
  const { functions, unresolved } = serverlessFunctions(doc);
  const routes = [];
  for (const [fn, definition] of Object.entries(functions)) {
    for (const event of asArray(definition?.events)) {
      for (const type of ["http", "httpApi"]) {
        if (event?.[type] === undefined) continue;
        const route = serverlessRoute(doc, fn, type, event[type]);
        if (route) routes.push(route);
      }
    }
  }
  return { routes, unresolved };
}

// ---- SAM ----

const SAM_APIS = {
  HttpApi: { idKey: "ApiId", globalKey: "HttpApi" },
  Api: { idKey: "RestApiId", globalKey: "Api" },
};

// Globalsと、APIリソースの設定を合わせる（SAMは、マッピングを結合し、配列を連結する）
function samApiProps(doc, type, event) {
  const { idKey, globalKey } = SAM_APIS[type];
  const ref = event[idKey]?.["!Ref"] ?? event[idKey]?.Ref;
  const own = asObject(doc.Resources[ref]?.Properties);
  const global = asObject(doc.Globals?.[globalKey]);
  return {
    Auth: { ...global.Auth, ...own.Auth },
    DefaultRouteSettings: { ...global.DefaultRouteSettings, ...own.DefaultRouteSettings },
    RouteSettings: { ...global.RouteSettings, ...own.RouteSettings },
    MethodSettings: [...asArray(global.MethodSettings), ...asArray(own.MethodSettings)],
  };
}

function samAuthorized(api, event) {
  const authorizer = event.Auth?.Authorizer ?? api.Auth.DefaultAuthorizer;
  return authorizer !== undefined && authorizer !== "NONE";
}

function samThrottles(type, api, route) {
  if (type === "HttpApi") {
    return hasCfnLimits({ ...api.DefaultRouteSettings, ...api.RouteSettings[routeKey(route)] });
  }
  return api.MethodSettings.some((setting) => {
    const path = normalizePath(setting?.ResourcePath);
    const all = setting?.HttpMethod === "*" && path === "/*";
    const same = String(setting?.HttpMethod).toUpperCase() === route.method && path === route.path;
    return (all || same) && hasCfnLimits(setting);
  });
}

function samRoute(doc, fn, resource, event) {
  const type = event?.Type;
  if (!Object.hasOwn(SAM_APIS, type)) return null;
  const props = asObject(event.Properties);
  const route = { ...parseEvent({ method: props.Method, path: props.Path }), fn };
  // HttpApiでPath・Methodを省くと、全ての経路を受ける$default経路になる
  if (props.Path === undefined) route.path = "*";
  const api = samApiProps(doc, type, props);
  if (route.method === "OPTIONS" || samAuthorized(api, props)) return null;
  return { ...route, throttled: samThrottles(type, api, route), exemption: resource.Metadata?.DevStandardsThrottlingExempt };
}

function samRoutes(doc) {
  const routes = [];
  for (const [fn, resource] of Object.entries(asObject(doc.Resources))) {
    if (resource?.Type !== "AWS::Serverless::Function") continue;
    for (const event of Object.values(asObject(resource.Properties?.Events))) {
      const route = samRoute(doc, fn, resource, event);
      if (route) routes.push(route);
    }
  }
  return { routes, unresolved: 0 };
}

// ---- 判定 ----

// 戻り値: { violations: [{ file, name, problems: [] }], checked: n, exempt: n, unresolved: n }
function check(doc, file) {
  const { routes, unresolved } = doc?.functions ? serverlessRoutes(doc) : samRoutes(asObject(doc));
  const result = { violations: [], checked: 0, exempt: 0, unresolved };
  for (const route of routes) {
    const reason = route.exemption;
    if (typeof reason === "string" && reason.trim() !== "") {
      result.exempt++;
      continue;
    }
    result.checked++;
    const problems = [];
    if (reason !== undefined) problems.push("スロットリングの除外には、理由（空でない文字列）が必要");
    if (!route.throttled) problems.push("スロットリングの設定が無い");
    if (problems.length > 0) result.violations.push({ file, name: `${route.fn} ${routeKey(route)}`, problems });
  }
  return result;
}

function checkFiles(files) {
  const yaml = require("js-yaml");
  const schema = buildSchema(yaml);
  const total = { violations: [], checked: 0, exempt: 0, unresolved: 0, missing: [] };
  for (const file of files) {
    if (!fs.existsSync(file)) {
      total.missing.push(file);
      continue;
    }
    const r = check(yaml.load(fs.readFileSync(file, "utf8"), { schema }), file);
    total.violations.push(...r.violations);
    for (const k of ["checked", "exempt", "unresolved"]) total[k] += r[k];
  }
  return total;
}

function report(total, mode) {
  console.log(`検査した公開ルート: ${total.checked}件、対象外: ${total.exempt}件`);
  if (total.missing.length > 0) console.log(`::warning::存在しないファイル（対象が無いためスキップ）: ${total.missing.join("、")}`);
  if (total.unresolved > 0) console.log(`::warning::別ファイルへ分割したfunctionsは未検査です（${total.unresolved}件）。分割先も検査の対象へ指定してください`);
  if (total.violations.length === 0) {
    console.log("公開ルートのスロットリング設定に、問題は見つかりませんでした。");
    return;
  }
  for (const v of total.violations) {
    console.log(`- ${v.file} ${v.name}: ${v.problems.join(" / ")}`);
    if (mode === "warn") console.log(`::warning file=${v.file}::${v.name}: ${v.problems.join(" / ")}`);
  }
  console.log("設定例: docs/backend/api-data/public-endpoint-throttling-pattern.md（dev-standards）");
}

function main() {
  const [mode, ...files] = process.argv.slice(2);
  if (!["warn", "fail"].includes(mode) || files.length === 0) {
    console.error("使い方: check-api-throttling.js <warn|fail> <ファイル>...");
    process.exit(2);
  }
  const total = checkFiles(files);
  report(total, mode);
  if (total.violations.length === 0) return;
  if (mode === "fail") process.exit(1);
  console.log("警告のみ（失敗にはしません）。是正後に、modeをfailへ切り替えてください。");
}

if (require.main === module) main();

module.exports = { check };
