// axeによる動的アクセシビリティ検査とラチェット運用
// （karuta frontend/e2e/axe.jsを一般化。dev-standards#1832候補14）。
// jsx-a11yの静的検査・Lighthouseのスコアでは拾えない、表示状態に依存する違反を
// 実ブラウザで検査する。結果JSONを書き出してPlaywrightレポートへ添付し、
// 既知違反IDリストに無い新規違反だけを失敗させる（既知分は段階的に解消する）。
//
// @axe-core/playwrightはsymlink経由では参照側のnode_modulesを解決できないことが
// あるため、AxeBuilderは呼び出し側から渡す。参照側でdevDependencyへ追加すること。
//
// 使い方:
//   import AxeBuilder from '@axe-core/playwright';
//   import { runAxeCheck } from './axeCheck.js'; // symlink
//   await runAxeCheck(page, testInfo, 'home-view', { AxeBuilder, knownViolationIds: [] });
import fs from 'node:fs';
import path from 'node:path';

/** 既知リストに無い違反だけを返す（ラチェット判定の核。単体テスト対象） */
export function newViolations(violations, knownViolationIds = []) {
  return violations.filter((v) => !knownViolationIds.includes(v.id));
}

export function formatAxeViolations(violations, name) {
  const summary = violations.map((v) => `- [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}件)`).join('\n');
  return `axeアクセシビリティ検査で既知のリストにない違反が見つかりました（${name}）:\n${summary}`;
}

/**
 * ページの現在の状態に対してaxeを実行する。
 * nameはASCII安全な識別子（結果ファイル名になるため、パス区切り等は受け付けない）。
 * resultsDir既定はcwd直下のe2e-axe-results（CI側の可視化が読む場所を揃えるため）。
 * 既知リストに残す違反は、解消方針・残課題をissueで管理し、解消したらリストから外す
 */
export async function runAxeCheck(page, testInfo, name, { AxeBuilder, knownViolationIds = [], resultsDir } = {}) {
  if (typeof AxeBuilder !== 'function') {
    throw new Error('runAxeCheckには、参照側でimportした@axe-core/playwrightのAxeBuilderを渡してください。');
  }
  if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) {
    throw new Error(`nameはASCII安全な識別子で指定してください。受け取った値: ${JSON.stringify(name)}`);
  }
  const results = await new AxeBuilder({ page }).analyze();
  const body = JSON.stringify(results.violations, null, 2);
  const dir = resultsDir ?? path.resolve(process.cwd(), 'e2e-axe-results');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${name}.json`), body, 'utf-8');
  await testInfo.attach(`axe-${name}`, { body, contentType: 'application/json' });

  const fresh = newViolations(results.violations, knownViolationIds);
  if (fresh.length > 0) throw new Error(formatAxeViolations(fresh, name));
  return results.violations;
}
