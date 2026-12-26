import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reportToJobSummary } from "../src/lib/report.js";

describe("reportToJobSummary", () => {
  it("既存内容を消さずに区切り付きで追記する", async () => {
    const dir = await mkdtemp(join(tmpdir(), "report-test-"));
    const summaryPath = join(dir, "summary.md");
    await writeFile(summaryPath, "既存の内容\n");

    await reportToJobSummary("新しい要約", { summaryPath });
    await reportToJobSummary("次の要約", { summaryPath });

    await expect(readFile(summaryPath, "utf8")).resolves.toBe(
      "既存の内容\n新しい要約\n\n---\n\n次の要約\n\n---\n\n",
    );
  });

  it("出力先が未設定（undefined・空文字）のとき何もせずエラーにもならない", async () => {
    await expect(reportToJobSummary("要約", { summaryPath: undefined })).resolves.toBeUndefined();
    await expect(reportToJobSummary("要約", { summaryPath: "" })).resolves.toBeUndefined();
  });
});
