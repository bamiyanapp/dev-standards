"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { auditActions } = require("./audit-actions.js");

test("auditActions: タグ参照と権限の無さを出す", () => {
  const files = [
    {
      path: ".github/workflows/a.yml",
      content: "permissions:\n  contents: read\nsteps:\n  - uses: actions/checkout@v7\n  - uses: peaceiris/actions-gh-pages@84c30a85c19949d7eee79c4ff27748b70285e453 # v4\n  - uses: ./.github/actions/local\n",
    },
    { path: ".github/workflows/b.yml", content: "jobs: {}\n" },
  ];
  const result = auditActions(files);
  assert.deepEqual(result.unpinned, [{ path: ".github/workflows/a.yml", ref: "actions/checkout@v7" }]);
  assert.deepEqual(result.noPermissions, [".github/workflows/b.yml"]);
});
