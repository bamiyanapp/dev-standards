"use strict";

// リポジトリの中身（依存・インフラ定義・言語・ファイルの置き場）から、ハブページの技術の語彙
// （site/apps.json の techs）に当てはまるものを選ぶ（issue #2228）。
// ネットワークは使わない。リポジトリの読み取りは fetch-apps.js が行い、ここへ中身だけを渡す。
//
// 語彙の各項目は、detect に拾うための印を持つ。
//   npm: package.json の依存のパッケージ名
//   python: requirements系・pyproject.toml の依存のパッケージ名
//   cfn: CloudFormationのリソース型（"*"は、どれか1つでもあれば）
//   languages: GitHubの言語の内訳（全体の10%以上を占めるもの）
//   paths: ファイルまたはディレクトリ（末尾が"/"ならディレクトリの下）の置き場
// 語彙に無い技術は、出さない。

// 読みに行くファイルの深さ（"a/b.json"は2）と、種類ごとの件数の上限
const MAX_DEPTH = 2;
const MAX_CFN_DEPTH = 3;
const MAX_FILES = { npm: 6, python: 6, cfn: 8 };
// 言語の内訳は、全体のこの割合以上のものだけを使う（設定ファイルのわずかなコードを除く）
const LANGUAGE_MIN_SHARE = 0.1;
const CFN_DIRECTORIES = new Set(["infra", "cloudformation", "cfn", "template"]);

function baseName(filePath) {
  return filePath.slice(filePath.lastIndexOf("/") + 1);
}

function depthOf(filePath) {
  return filePath.split("/").length;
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
      if (CFN_DIRECTORIES.has(filePath.split("/")[0])) return true;
      return /^template\.(ya?ml|json)$/.test(baseName(filePath)) && depthOf(filePath) <= MAX_DEPTH;
    }, MAX_FILES.cfn),
  };
}

function matchesPath(entry, filePath) {
  if (entry.endsWith("/")) return filePath.startsWith(entry);
  return filePath === entry || filePath.endsWith(`/${entry}`);
}

// evidence: { npm: [], python: [], cfn: [], languages: [{name, share}], paths: [] }。語彙の並びのまま、idを返す
function detectTechs(techs, evidence) {
  const npm = new Set(evidence.npm || []);
  const python = new Set((evidence.python || []).map(normalizePythonName));
  const cfn = new Set(evidence.cfn || []);
  const languages = new Set((evidence.languages || []).filter((item) => item.share >= LANGUAGE_MIN_SHARE).map((item) => item.name));
  const paths = evidence.paths || [];
  return techs
    .filter(({ detect }) => {
      if (!detect) return false;
      return (
        (detect.npm || []).some((name) => npm.has(name)) ||
        (detect.python || []).some((name) => python.has(normalizePythonName(name))) ||
        (detect.cfn || []).some((type) => (type === "*" ? cfn.size > 0 : cfn.has(type))) ||
        (detect.languages || []).some((name) => languages.has(name)) ||
        (detect.paths || []).some((entry) => paths.some((filePath) => matchesPath(entry, filePath)))
      );
    })
    .map((tech) => tech.id);
}

module.exports = {
  parseNpmPackages,
  parsePythonPackages,
  parseCfnTypes,
  languageShares,
  selectFiles,
  detectTechs,
  normalizePythonName,
  LANGUAGE_MIN_SHARE,
  MAX_FILES,
};
