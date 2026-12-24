// YAMLのテキストから、指定したキー直下の`- 値`の並びを読む、テスト用の関数（dev-standards#1835）。
// serverless.ymlのcustom.allowedOrigins（API GatewayのCORS設定）と、コード側の一覧が一致することの、
// テストに使う。YAMLのパーサーは使わず、キーの行と、直後に続く`- `の行だけを読む（依存を増やさないため）。
// 値の後ろのコメント（` # ...`）と、前後の空白・引用符は除く。
//
// yamlText: YAMLのテキスト
// key: キー名（例: "allowedOrigins"）。行頭の空白は、問わない
// 戻り値: 値の配列。キーが無い場合は、例外を投げる（一致テストが、黙って空配列同士で通ることを防ぐ）
export function readYamlList(yamlText, key) {
  const lines = yamlText.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^\\s*${key}:\\s*(#.*)?$`).test(line));
  if (start === -1) throw new Error(`YAMLにキー「${key}」が見つかりません`);
  const keyIndent = lines[start].match(/^\s*/)[0].length;
  const values = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    const match = line.match(/^(\s*)-\s(.*)$/);
    if (!match || match[1].length < keyIndent) break;
    values.push(match[2].trimStart().replace(/\s#.*/, "").trim().replace(/^(["'])(.*)\1$/, "$2"));
  }
  return values;
}
