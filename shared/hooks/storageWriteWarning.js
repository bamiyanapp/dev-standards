// ストレージの書き込み失敗（容量超過・プライベートモード等）の警告を、同じ保存先・同じkeyで1回だけ出す。
// useLocalStorageStateとuseSessionStorageStateが共通で使う（dev-standards#2720）。
// 画面の動きを、保存の都合で止めない。ただし、保存できていないことは、開発者が気づけるようにする。
const warned = new Set();

export function warnStorageWriteFailureOnce(storageName, key, error) {
  const id = `${storageName}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  const reason = error && error.name ? `${error.name}` : "unknown";
  console.warn(`${storageName}へ"${key}"を保存できませんでした（${reason}）。画面の状態は、メモリ上で保ちます`);
}

export function resetStorageWriteWarningsForTests() {
  warned.clear();
}
