"use strict";

// PRの変更ファイルから、実行すべきE2Eパッケージだけを選ぶ（bamiyanapp/dev-standards#1705）。
// 全アプリのE2Eを毎PRで回すと、本番APIの日次上限（AI呼び出し等）を使い切る問題への対策。
//
// - e2e_packagesの各要素の`paths`（globの配列）に、変更ファイルが1つでも一致したら選ぶ
// - `paths`を持たない要素は、常に選ぶ（従来どおり）
// - 変更ファイルの一覧が空（取得失敗等）の場合は、安全側として全要素を選ぶ
// - 共通ファイル（.github/workflows/配下・ルートのpackage.json・package-lock.json）の変更も全要素を選ぶ
//
// 使い方: E2E_PACKAGES='[...]' CHANGED_FILES='a\nb' node select-e2e-packages.js
// 出力: 選択した要素のJSON配列（標準出力の1行）

const ALWAYS_ALL = [".github/workflows/**", "package.json", "package-lock.json"];

function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        re += ".*";
        i++;
        if (glob[i + 1] === "/") i++;
      } else {
        re += "[^/]*";
      }
    } else {
      re += c.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${re}$`);
}

function matches(globs, files) {
  const res = globs.map(globToRegExp);
  return files.some((f) => res.some((r) => r.test(f)));
}

function select(packages, files) {
  if (files.length === 0 || matches(ALWAYS_ALL, files)) return packages;
  return packages.filter((p) => !Array.isArray(p.paths) || p.paths.length === 0 || matches([...p.paths, `${p.dir}/**`], files));
}

function main() {
  const packages = JSON.parse(process.env.E2E_PACKAGES || "[]");
  const files = (process.env.CHANGED_FILES || "").split("\n").map((s) => s.trim()).filter(Boolean);
  process.stdout.write(`${JSON.stringify(select(packages, files))}\n`);
}

if (require.main === module) main();

module.exports = { globToRegExp, matches, select };
