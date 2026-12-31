"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createLinter } = require("actionlint");
const { filterKnownFalsePositives } = require("./lint-workflow-results.js");

const workflow = (expression) => `name: t
on: workflow_dispatch
jobs:
  j:
    runs-on: ubuntu-latest
    steps:
      - run: echo "\${{ ${expression} }}"
`;

async function lintFiltered(expression) {
  const lint = await createLinter();
  return filterKnownFalsePositives(lint(workflow(expression), "t.yml"));
}

test("vars（リポジトリ変数）の参照は、誤検知として取り除く", async () => {
  assert.deepEqual(await lintFiltered("vars.AWS_DEPLOY_ROLE_ARN"), []);
  assert.deepEqual(await lintFiltered("vars['X']"), []);
});

test("vars以外の、本当の間違いは、取り除かない", async () => {
  const results = await lintFiltered("nosuchcontext.X");
  assert.equal(results.length, 1);
  assert.match(results[0].message, /undefined variable "nosuchcontext"/);
});

const concurrencyWorkflow = (key) => `name: t
on: workflow_dispatch
jobs:
  j:
    runs-on: ubuntu-latest
    concurrency:
      group: g
      ${key}: max
    steps:
      - run: echo ok
`;

test("concurrencyのqueue（待ち行列）は、誤検知として取り除く（#2112）", async () => {
  const lint = await createLinter();
  assert.deepEqual(filterKnownFalsePositives(lint(concurrencyWorkflow("queue"), "t.yml")), []);
});

test("concurrencyの、queue以外の知らないキーは、取り除かない", async () => {
  const lint = await createLinter();
  const results = filterKnownFalsePositives(lint(concurrencyWorkflow("queues"), "t.yml"));
  assert.equal(results.length, 1);
  assert.match(results[0].message, /unexpected key "queues"/);
});

test("filterKnownFalsePositives: varsの誤検知だけを取り除く", () => {
  const results = [
    { kind: "expression", message: 'undefined variable "vars". available variables are "env"' },
    { kind: "expression", message: 'undefined variable "foo". available variables are "env"' },
    { kind: "syntax-check", message: 'undefined variable "vars". something' },
  ];
  assert.equal(filterKnownFalsePositives(results).length, 2);
});

const selfReferenceWorkflow = (uses) => `name: t
on: workflow_dispatch
jobs:
  j:
    runs-on: ubuntu-latest
    steps:
      - uses: ${uses}
`;

test("自己リポジトリ参照（$/）は、誤検知として取り除く（#2278）", async () => {
  const lint = await createLinter();
  assert.deepEqual(
    filterKnownFalsePositives(lint(selfReferenceWorkflow("$/.github/actions/copy-release-config"), "t.yml")),
    [],
  );
});

test("版の無い、ほかのaction参照は、取り除かない", async () => {
  const lint = await createLinter();
  const results = filterKnownFalsePositives(lint(selfReferenceWorkflow("actions/checkout"), "t.yml"));
  assert.equal(results.length, 1);
  assert.match(results[0].message, /invalid format because ref is missing/);
});

test("job.workflow_sha（reusable workflow自身の版）は、誤検知として取り除く（#2645）", async () => {
  assert.deepEqual(await lintFiltered("job.workflow_sha"), []);
  assert.deepEqual(await lintFiltered("job.workflow_ref"), []);
});

test("jobの、workflow_*以外の知らないプロパティは、取り除かない", async () => {
  const results = await lintFiltered("job.workflow_nope");
  assert.equal(results.length, 1);
  assert.match(results[0].message, /workflow_nope/);
});
