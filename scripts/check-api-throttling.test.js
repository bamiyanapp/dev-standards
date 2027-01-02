"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");
const { check } = require("./check-api-throttling.js");
const { buildSchema } = require("./check-dynamodb-protection.js");

const load = (text) => yaml.load(text, { schema: buildSchema(yaml) });
const names = (result) => result.violations.map((v) => v.name);

// SAMのHTTP API。apiPropsは、HttpApiのPropertiesへ足す行
const samHttp = (apiProps = "", eventProps = "", extra = "") => load(`
${extra}
Resources:
  Api:
    Type: AWS::Serverless::HttpApi
    Properties:
      StageName: $default
${apiProps}
  Report:
    Type: AWS::Serverless::Function
    Properties:
      Events:
        Post:
          Type: HttpApi
          Properties:
            ApiId: !Ref Api
            Path: /report-client-error
            Method: post
${eventProps}
`);

const DEFAULT_ROUTE = `      DefaultRouteSettings:
        ThrottlingRateLimit: 20
        ThrottlingBurstLimit: 40`;

test("SAMのHTTP API: 設定の無い公開ルートは違反になる", () => {
  const result = check(samHttp(), "t.yaml");
  assert.deepEqual(names(result), ["Report POST /report-client-error"]);
});

test("SAMのHTTP API: DefaultRouteSettings・RouteSettings・Globalsのいずれかで成功する", () => {
  assert.deepEqual(names(check(samHttp(DEFAULT_ROUTE), "t")), []);
  const route = `      RouteSettings:
        "POST /report-client-error":
          ThrottlingRateLimit: 1
          ThrottlingBurstLimit: 5`;
  assert.deepEqual(names(check(samHttp(route), "t")), []);
  const globals = `Globals:
  HttpApi:
    DefaultRouteSettings:
      ThrottlingRateLimit: 20
      ThrottlingBurstLimit: 40`;
  assert.deepEqual(names(check(samHttp("", "", globals), "t")), []);
});

test("SAMのHTTP API: 片方の値だけ、または0は、未設定とみなす", () => {
  const rateOnly = `      DefaultRouteSettings:
        ThrottlingRateLimit: 20`;
  assert.equal(check(samHttp(rateOnly), "t").violations.length, 1);
  const zero = `      DefaultRouteSettings:
        ThrottlingRateLimit: 0
        ThrottlingBurstLimit: 0`;
  assert.equal(check(samHttp(zero), "t").violations.length, 1);
});

test("SAMのHTTP API: 認可のあるルートは対象外、Authorizer: NONEは対象に戻る", () => {
  const auth = `      Auth:
        DefaultAuthorizer: Jwt`;
  assert.equal(check(samHttp(auth), "t").checked, 0);
  const none = `            Auth:
              Authorizer: NONE`;
  assert.equal(check(samHttp(auth, none), "t").violations.length, 1);
});

test("SAMのREST API: MethodSettingsの全体指定・個別指定で成功し、無ければ違反になる", () => {
  const rest = (settings) => load(`
Resources:
  Api:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
${settings}
  Rank:
    Type: AWS::Serverless::Function
    Properties:
      Events:
        Post:
          Type: Api
          Properties:
            RestApiId: !Ref Api
            Path: /ranking
            Method: post
`);
  const entry = (method, resourcePath) => `      MethodSettings:
        - HttpMethod: "${method}"
          ResourcePath: "${resourcePath}"
          ThrottlingRateLimit: 5
          ThrottlingBurstLimit: 10`;
  assert.equal(check(rest(""), "t").violations.length, 1);
  assert.equal(check(rest(entry("*", "/*")), "t").violations.length, 0);
  assert.equal(check(rest(entry("POST", "/~1ranking")), "t").violations.length, 0);
  assert.equal(check(rest(entry("GET", "/ranking")), "t").violations.length, 1);
});

const osls = (extra = "", events = `
      - http:
          path: report-client-error
          method: post`) => load(`
service: s
provider:
  name: aws
${extra}
functions:
  report:
    handler: h.report
    events:${events}
`);

const PLUGIN = `plugins:
  - serverless-api-gateway-throttling
custom:
  apiGatewayThrottling:
    maxRequestsPerSecond: 20
    maxConcurrentRequests: 40`;

test("OSLSのREST API: 設定の無い公開ルートは違反、プラグインの全体設定があれば成功する", () => {
  assert.deepEqual(names(check(osls(), "t")), ["report POST /report-client-error"]);
  assert.deepEqual(names(check(osls(PLUGIN), "t")), []);
});

test("OSLSのREST API: プラグインかcustom.apiGatewayThrottlingが欠けると、適用されないため違反になる", () => {
  const events = `
      - http:
          path: report-client-error
          method: post
          throttling:
            maxRequestsPerSecond: 1
            maxConcurrentRequests: 5`;
  assert.equal(check(osls("", events), "t").violations.length, 1);
  assert.equal(check(osls("plugins:\n  - serverless-api-gateway-throttling", events), "t").violations.length, 1);
  assert.equal(check(osls("custom:\n  apiGatewayThrottling:\n    maxRequestsPerSecond: 20\n    maxConcurrentRequests: 40"), "t").violations.length, 1);
  const emptyCustom = "plugins:\n  - serverless-api-gateway-throttling\ncustom:\n  apiGatewayThrottling: {}";
  assert.equal(check(osls(emptyCustom), "t").violations.length, 1);
  assert.equal(check(osls(emptyCustom, events), "t").violations.length, 0);
});

test("OSLSのREST API: ルート個別のdisabledは違反、authorizerのあるルートとoptionsは対象外", () => {
  const disabled = `
      - http:
          path: a
          method: post
          throttling:
            disabled: true`;
  assert.equal(check(osls(PLUGIN, disabled), "t").violations.length, 1);
  const skipped = `
      - http:
          path: a
          method: post
          authorizer: auth
      - http: OPTIONS a`;
  assert.equal(check(osls("", skipped), "t").checked, 0);
});

test("OSLSのREST API: private: trueは、usagePlanのthrottleがあれば成功する", () => {
  const events = `
      - http:
          path: a
          method: post
          private: true`;
  const plan = `  apiGateway:
    usagePlan:
      throttle:
        rateLimit: 5
        burstLimit: 10`;
  assert.equal(check(osls("", events), "t").violations.length, 1);
  assert.equal(check(osls(plan, events), "t").violations.length, 0);
});

test("OSLSのHTTP API: resources.extensions.HttpApiStageの全体指定・ルート指定で成功する", () => {
  const events = `
      - httpApi: POST /report-client-error`;
  const ext = (settings) => `resources:
  extensions:
    HttpApiStage:
      Properties:
${settings}`;
  const values = "{ ThrottlingRateLimit: 1, ThrottlingBurstLimit: 5 }";
  assert.equal(check(osls("", events), "t").violations.length, 1);
  assert.equal(check(osls(ext(`        DefaultRouteSettings: ${values}`), events), "t").violations.length, 0);
  assert.equal(check(osls(ext(`        RouteSettings:\n          "POST /report-client-error": ${values}`), events), "t").violations.length, 0);
  assert.equal(check(osls(ext(`        RouteSettings:\n          "GET /other": ${values}`), events), "t").violations.length, 1);
});

test("除外は、理由があるときだけ認める", () => {
  const exempt = (key, reason) => `custom:\n  devStandardsThrottlingExempt:\n    "${key}": ${reason}`;
  assert.equal(check(osls(exempt("report", "CDの後処理で設定")), "t").violations.length, 0);
  assert.equal(check(osls(exempt("POST /report-client-error", "CDの後処理で設定")), "t").exempt, 1);
  const empty = check(osls(exempt("report", '""')), "t");
  assert.match(empty.violations[0].problems[0], /理由/);
  const sam = (reason) => load(`
Resources:
  Fn:
    Type: AWS::Serverless::Function
    Metadata:
      DevStandardsThrottlingExempt: ${reason}
    Properties:
      Events:
        E: { Type: HttpApi, Properties: { Path: /a, Method: get } }
`);
  assert.equal(check(sam("社内向けの検証用"), "t").violations.length, 0);
  assert.equal(check(sam("true"), "t").violations.length, 1);
});

test("分割して読めないfunctionsは、未検査として知らせる", () => {
  const result = check(load("service: s\nfunctions:\n  - ${file(./f.yml)}\n"), "t");
  assert.equal(result.checked, 0);
  assert.equal(result.unresolved, 1);
});

test("CLI: failは違反で終了コード1、設定済みは0、warnは違反でも0", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "throttling-"));
  const write = (name, extra) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, `service: s\n${extra}\nfunctions:\n  f:\n    events:\n      - http: POST a\n`);
    return file;
  };
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, "check-api-throttling.js"), ...args], { encoding: "utf8" });
  const bad = write("bad.yml", "");
  assert.equal(run("fail", bad).status, 1);
  assert.equal(run("fail", write("ok.yml", PLUGIN)).status, 0);
  const warned = run("warn", bad);
  assert.equal(warned.status, 0);
  assert.match(warned.stdout, /::warning file=/);
  assert.equal(run("fail", path.join(dir, "none.yml")).status, 0);
  assert.equal(run("bogus", bad).status, 2);
});
