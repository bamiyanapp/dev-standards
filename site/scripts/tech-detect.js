"use strict";

// リポジトリの中身（依存・インフラ定義・言語・ファイルの置き場）から、ハブページの技術の語彙
// （site/apps.json の techs）に当てはまるものを選ぶ（issue #2228）。
// ネットワークは使わない。リポジトリの読み取りは fetch-apps.js が行い、ここへ中身だけを渡す。
//
// 語彙の各項目は、detect に拾うための印を持つ。
//   npm: package.json の依存のパッケージ名
//   python: requirements系・pyproject.toml の依存のパッケージ名
//   cfn: CloudFormationのリソース型（"*"は、どれか1つでもあれば）
//   serverless: serverless.yml の中身の印。"functions"は関数を定義しているとき、"framework"は設定があるとき（"*"は、どれか1つでもあれば）
//   languages: GitHubの言語の内訳（全体の10%以上を占めるもの）
//   paths: ファイルまたはディレクトリ（末尾が"/"ならディレクトリの下）の置き場
//   text: 決まったファイルの本文に、そのまま（部分一致で）出てくる語（issue #2282）。READMEと、テスト・変更履歴の中の語は、証拠にしない
// 語彙に無い技術は、出さない。

// 読みに行くファイルの深さ（"a/b.json"は2）と、種類ごとの件数の上限
const MAX_DEPTH = 2;
const MAX_CFN_DEPTH = 3;
const MAX_FILES = { npm: 6, python: 6, cfn: 12, serverless: 8, text: 16 };
// 本文を読むファイルのうち、配備のworkflowに使う枠（残りは、名前に手がかりのあるソース）
const MAX_TEXT_WORKFLOWS = 6;
const MAX_SERVERLESS_DEPTH = 3;
// 言語の内訳は、全体のこの割合以上のものだけを使う（設定ファイルのわずかなコードを除く）
const LANGUAGE_MIN_SHARE = 0.1;
// インフラ定義の置き場。1階層目がこの名前のとき、yaml・jsonを読む
const CFN_DIRECTORIES = new Set(["infra", "cloudformation", "cfn", "template"]);
// アプリの置き場とも兼ねる名前。yamlだけを読む（jsonはアプリのデータが多い）
const CFN_YAML_DIRECTORIES = new Set(["backend", "deploy", "aws", "iac", "stacks"]);
// インフラ定義ではないJSON。読む枠を使い切らないよう、除く
const NON_DEFINITION_JSON = /^(package(-lock)?|npm-shrinkwrap|tsconfig[\w.-]*|jsconfig[\w.-]*)\.json$/;
const SERVERLESS_FILE = /^serverless\.ya?ml$/;

function baseName(filePath) {
  return filePath.slice(filePath.lastIndexOf("/") + 1);
}

function depthOf(filePath) {
  return filePath.split("/").length;
}

// ---- 本文を読むファイルの選び方（issue #2282） ----
// 製品の技術ではないworkflow（開発用のAI・評価）と、証拠にしないもの（テスト・文書・変更履歴・生成物）は、読まない
const WORKFLOW_FILE = /^\.github\/workflows\/[^/]+\.ya?ml$/;
const DEPLOY_WORKFLOW = /(?:^|[-_.])(?:deploy|cd)(?:[-_.]|$)/i;
const NON_PRODUCT_WORKFLOW = /agent|eval/i;
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|py)$/;
const NON_EVIDENCE_DIRECTORY = /(?:^|\/)(?:node_modules|dist|build|coverage|docs?|tests?|__tests__|__mocks__|e2e|fixtures?)\//;
const NON_EVIDENCE_FILE = /\.(?:test|spec|stories)\.|^(?:readme|changelog)/i;
const isEvidencePath = (filePath) => !NON_EVIDENCE_DIRECTORY.test(filePath) && !NON_EVIDENCE_FILE.test(baseName(filePath));
// ソースの名前（パス）に含まれる語。語の単位で比べる（timeline の line は、当てはまらない）
const SOURCE_HINT_WORDS = new Set([
  "speech", "voice", "motion", "orientation", "bluetooth", "ble", "line", "liff", "sensor", "maps", "map",
  "gemini", "geolocation", "location", "camera", "polly", "recognition", "synthesis", "onnx", "inference",
  "login", "signin", "google", "cognito", "gsi", "oauth", "firebase", "pwa", "tfjs", "mediapipe", "hooks",
]);

// パスを、語に分ける（camelCase・区切り記号）。例: src/hooks/useSpeechRecognition.ts → src hooks use speech recognition ts
function pathWords(filePath) {
  return filePath
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

// ファイル名の語のうち、手がかりの語
function nameHintWords(filePath) {
  return [...new Set(pathWords(baseName(filePath)).filter((word) => SOURCE_HINT_WORDS.has(word)))];
}

// ファイル名に手がかりの語があるものだけを選ぶ（ディレクトリ名だけでは、App.tsx や設定ファイルまで選んでしまう）。
// 1つの語（例: line）のファイルだけで枠を使い切らないよう、手がかりの語ごとに、1件ずつ順に選ぶ
function selectSources(blobs, limit) {
  const rank = (a, b) => depthOf(a) - depthOf(b) || (a < b ? -1 : 1);
  const candidates = blobs.filter((filePath) => SOURCE_FILE.test(filePath) && isEvidencePath(filePath));
  const queues = [...SOURCE_HINT_WORDS]
    .map((word) => candidates.filter((filePath) => nameHintWords(filePath).includes(word)).sort(rank))
    .filter((queue) => queue.length > 0);
  const picked = new Set();
  while (picked.size < limit && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      while (queue.length > 0 && picked.has(queue[0])) queue.shift();
      if (queue.length > 0 && picked.size < limit) picked.add(queue.shift());
    }
  }
  return [...picked];
}

// 配備のworkflowを先に、残りを、手がかりの語ごとのソースの順に選ぶ。件数は、MAX_FILES.text まで
function selectTextFiles(blobs) {
  const workflows = blobs
    .filter((filePath) => WORKFLOW_FILE.test(filePath) && DEPLOY_WORKFLOW.test(baseName(filePath).replace(/\.ya?ml$/, "")))
    .filter((filePath) => !NON_PRODUCT_WORKFLOW.test(baseName(filePath)))
    .sort()
    .slice(0, MAX_TEXT_WORKFLOWS);
  return [...workflows, ...selectSources(blobs, MAX_FILES.text - workflows.length)];
}

function parseNpmPackages(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return [];
  }
  return ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"].flatMap((key) =>
    Object.keys(json?.[key] || {})
  );
}

// PyPIのパッケージ名は、大文字小文字と「- _ .」の違いを区別しない
function normalizePythonName(name) {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}

// requirements系は1行1パッケージ、pyproject.tomlは引用符つきの要求仕様を拾う。
// 無関係な文字列が混ざっても、語彙とのつき合わせで落ちる
const PYTHON_SPEC = /^([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*(?:[<>=!~;@\s].*)?$/;

function parsePythonPackages(text) {
  const names = new Set();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const quoted = [...line.matchAll(/["']([^"']+)["']/g)].map((match) => match[1]);
    const candidates = quoted.length > 0 ? quoted : [line.replace(/\s+#.*$/, "")];
    for (const candidate of candidates) {
      const match = PYTHON_SPEC.exec(candidate.trim());
      if (match) names.add(normalizePythonName(match[1]));
    }
  }
  return [...names];
}

function parseCfnTypes(text) {
  const types = new Set();
  for (const match of text.matchAll(/Type["']?\s*:\s*["']?(AWS::[A-Za-z0-9]+::[A-Za-z0-9]+)/g)) {
    types.add(match[1]);
  }
  return [...types];
}

// serverless.yml の中身。"framework"は設定（service・provider）があるとき、
// "functions"は関数を定義しているとき（functions: に handler か image があるか、別ファイルから読むとき）。
// S3・CloudFrontだけを定義するものは、Lambdaではないので、"functions"にしない
function parseServerless(text) {
  const body = String(text || "")
    .split("\n")
    .filter((line) => !/^\s*#/.test(line))
    .join("\n");
  const tokens = [];
  if (/^(service|provider)\s*:/m.test(body)) tokens.push("framework");
  const functions = /^functions\s*:[ \t]*(.*)$/m.exec(body);
  if (functions) {
    const inline = functions[1].replace(/\s+#.*$/, "").trim();
    const rest = body.slice(functions.index + functions[0].length);
    const hasInline = inline !== "" && !/^(\{\s*\}|\[\s*\])$/.test(inline);
    if (hasInline || /^[ \t]+(handler|image)\s*:/m.test(rest)) tokens.push("functions");
  }
  return tokens;
}

// GitHubの言語の内訳（言語名→バイト数）を、割合の一覧にする
function languageShares(bytesByLanguage) {
  const entries = Object.entries(bytesByLanguage || {});
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  return total === 0 ? [] : entries.map(([name, bytes]) => ({ name, share: bytes / total }));
}

// リポジトリ内の全ファイルの一覧から、中身を読むファイルを選ぶ
function selectFiles(paths) {
  const blobs = paths.filter((filePath) => !filePath.includes("node_modules/"));
  const pick = (test, limit) => blobs.filter(test).sort().slice(0, limit);
  return {
    npm: pick((filePath) => baseName(filePath) === "package.json" && depthOf(filePath) <= MAX_DEPTH, MAX_FILES.npm),
    python: pick(
      (filePath) => /^(requirements[\w.-]*\.txt|pyproject\.toml)$/.test(baseName(filePath)) && depthOf(filePath) <= MAX_DEPTH,
      MAX_FILES.python
    ),
    cfn: pick((filePath) => {
      if (!/\.(ya?ml|json)$/.test(filePath) || depthOf(filePath) > MAX_CFN_DEPTH) return false;
      const name = baseName(filePath);
      if (SERVERLESS_FILE.test(name) || NON_DEFINITION_JSON.test(name)) return false;
      const top = filePath.split("/")[0];
      if (CFN_DIRECTORIES.has(top)) return true;
      if (CFN_YAML_DIRECTORIES.has(top) && /\.ya?ml$/.test(filePath)) return true;
      return /^template\.(ya?ml|json)$/.test(name) && depthOf(filePath) <= MAX_DEPTH;
    }, MAX_FILES.cfn),
    serverless: pick(
      (filePath) => SERVERLESS_FILE.test(baseName(filePath)) && depthOf(filePath) <= MAX_SERVERLESS_DEPTH,
      MAX_FILES.serverless
    ),
    text: selectTextFiles(blobs),
  };
}

function matchesPath(entry, filePath) {
  if (entry.endsWith("/")) return filePath.startsWith(entry);
  return filePath === entry || filePath.endsWith(`/${entry}`);
}

// evidence: { npm: [], python: [], cfn: [], serverless: [], languages: [{name, share}], paths: [], text: [本文] }。語彙の並びのまま、idを返す
function detectTechs(techs, evidence) {
  const npm = new Set(evidence.npm || []);
  const python = new Set((evidence.python || []).map(normalizePythonName));
  const cfn = new Set(evidence.cfn || []);
  const serverless = new Set(evidence.serverless || []);
  const languages = new Set((evidence.languages || []).filter((item) => item.share >= LANGUAGE_MIN_SHARE).map((item) => item.name));
  const paths = evidence.paths || [];
  const texts = (evidence.text || []).map(String);
  return techs
    .filter(({ detect }) => {
      if (!detect) return false;
      return (
        (detect.npm || []).some((name) => npm.has(name)) ||
        (detect.python || []).some((name) => python.has(normalizePythonName(name))) ||
        (detect.cfn || []).some((type) => (type === "*" ? cfn.size > 0 : cfn.has(type))) ||
        (detect.serverless || []).some((token) => (token === "*" ? serverless.size > 0 : serverless.has(token))) ||
        (detect.languages || []).some((name) => languages.has(name)) ||
        (detect.paths || []).some((entry) => paths.some((filePath) => matchesPath(entry, filePath))) ||
        (detect.text || []).some((word) => texts.some((body) => body.includes(word)))
      );
    })
    .map((tech) => tech.id);
}

module.exports = {
  parseNpmPackages,
  parsePythonPackages,
  parseCfnTypes,
  parseServerless,
  languageShares,
  selectFiles,
  selectTextFiles,
  detectTechs,
  normalizePythonName,
  LANGUAGE_MIN_SHARE,
  MAX_FILES,
};
