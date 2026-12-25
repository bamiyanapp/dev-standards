"use strict";

// CIが `npx -p <名前>@<版>` で固定している道具の版が、package.json・package-lock.json の版と食い違っていないかを調べる（dev-standards#2254）。
// 食い違うと、ローカル（preflight・lint:text）で通った文章が、CIの旧版のルールで落ちる（#2118）。
// - 完全に固定している道具（textlint@16.2.1）は、lockfileの版と一致していること
// - メジャーだけを固定している道具（typescript@5）は、メジャーが一致していること
// - package.json に無い道具は、比べる相手が無いため、対象外にする

const fs = require("node:fs");
const path = require("node:path");

const PIN_PATTERNS = [
  // -p NAME@VERSION / --package NAME@VERSION / --package=NAME@VERSION
  /(?:^|\s)(?:-p|--package)[ =](@?[\w./-]+?)@(\d[\w.-]*)/g,
  // npx [--yes|-y] NAME@VERSION
  /\bnpx(?:\s+(?:--yes|-y))*\s+(@?[\w./-]+?)@(\d[\w.-]*)/g,
];

// workflowの本文から、npxで版を固定している道具を取り出す。コメントの行は、読まない
function extractPins(text, file = "") {
  const pins = [];
  text.split("\n").forEach((line, index) => {
    if (!line.includes("npx") && !/(?:^|\s)(?:-p|--package)[ =]/.test(line)) return;
    if (line.trim().startsWith("#")) return;
    const seen = new Set();
    for (const pattern of PIN_PATTERNS) {
      for (const match of line.matchAll(pattern)) {
        const key = `${match[1]}@${match[2]}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pins.push({ name: match[1], version: match[2], file, line: index + 1 });
      }
    }
  });
  return pins;
}

const isExact = (version) => /^\d+\.\d+\.\d+/.test(version);
const majorOf = (version) => Number(String(version).split(".")[0]);

// pins: extractPinsの結果。packageJson・lock: それぞれの内容。戻り値: { errors, skipped }
function checkPins(pins, { packageJson, lock }) {
  const declared = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const errors = [];
  const skipped = [];
  for (const pin of pins) {
    const where = `${pin.file}:${pin.line}`;
    if (!(pin.name in declared)) {
      skipped.push(`${pin.name}@${pin.version}（package.jsonに無いため、比べない）`);
      continue;
    }
    const resolved = lock.packages?.[`node_modules/${pin.name}`]?.version;
    if (!resolved) {
      errors.push(`${where}: ${pin.name} が、package-lock.json にありません`);
    } else if (isExact(pin.version) && pin.version !== resolved) {
      errors.push(`${where}: ${pin.name}@${pin.version} は、lockfileの版（${resolved}）と、一致しません。CIの固定を ${resolved} に直してください`);
    } else if (!isExact(pin.version) && majorOf(pin.version) !== majorOf(resolved)) {
      errors.push(`${where}: ${pin.name}@${pin.version} は、lockfileの版（${resolved}）と、メジャーが違います`);
    }
  }
  return { errors, skipped };
}

function readPins(root) {
  const dir = path.join(root, ".github", "workflows");
  return fs.readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .flatMap((name) => extractPins(fs.readFileSync(path.join(dir, name), "utf8"), `.github/workflows/${name}`));
}

function main(root = path.join(__dirname, "..")) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
  const pins = readPins(root);
  const { errors, skipped } = checkPins(pins, { packageJson: read("package.json"), lock: read("package-lock.json") });
  console.log(`CIが npx で固定している道具 ${pins.length} 件を調べました（package.json に無いため比べないもの: ${skipped.length} 件）`);
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    console.error("CIとローカルで、道具の版が食い違うと、ローカルで通った文章が、CIで落ちます。固定の版を、lockfileに合わせてください");
    return 1;
  }
  console.log("CIの固定の版は、lockfileと一致しています");
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { extractPins, checkPins, readPins, main };
