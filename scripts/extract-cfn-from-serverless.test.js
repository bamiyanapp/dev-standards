"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const yaml = require("js-yaml");
const { buildSchema } = require("./check-dynamodb-protection.js");
const { extract, normalize } = require("./extract-cfn-from-serverless.js");

// CloudFrontの配信を1つ持つserverless.ymlを読み、取り出したリソースを返す
function extractDistribution(viewerCertificateLines, metadataLines = []) {
  const text = [
    "resources:",
    "  Resources:",
    "    Site:",
    "      Type: AWS::CloudFront::Distribution",
    ...metadataLines.map((line) => `      ${line}`),
    "      Properties:",
    "        DistributionConfig:",
    "          Enabled: true",
    ...viewerCertificateLines.map((line) => `          ${line}`),
  ].join("\n");
  return extract(yaml.load(text, { schema: buildSchema(yaml) })).Site;
}

const skippedIds = (resource) => (resource.Metadata?.checkov?.skip ?? []).map((s) => s.id);

test("!Ref・!GetAtt等のタグを、CloudFormationの関数の形に直す", () => {
  assert.deepEqual(normalize({ "!Ref": "A" }), { Ref: "A" });
  assert.deepEqual(normalize({ P: { "!GetAtt": "B.Arn" } }), { P: { "Fn::GetAtt": "B.Arn" } });
  assert.deepEqual(normalize([{ "!Sub": "x" }]), [{ "Fn::Sub": "x" }]);
});

test("resources.Resourcesとprovider.iam.role.statementsを、1つのテンプレートにする", () => {
  const doc = {
    provider: { iam: { role: { statements: [{ Effect: "Allow", Action: ["s3:GetObject"], Resource: "*" }] } } },
    resources: { Resources: { Bucket: { Type: "AWS::S3::Bucket" } } },
  };
  const r = extract(doc);
  assert.equal(r.Bucket.Type, "AWS::S3::Bucket");
  assert.equal(r.ProviderRole.Type, "AWS::IAM::Role");
  assert.equal(r.ProviderRole.Properties.Policies[0].PolicyDocument.Statement[0].Resource, "*");
});

test("statementsが無ければ、ロールを作らない。複数ファイルは、接頭辞で衝突を避ける", () => {
  assert.deepEqual(extract({}), {});
  assert.deepEqual(Object.keys(extract({ resources: { Resources: { A: {} } } }, "F0")), ["F0A"]);
});

test("CloudFrontの標準の証明書を使う配信は、理由つきでCKV_AWS_174の対象から除く", () => {
  const cases = [
    [],
    ["ViewerCertificate:"],
    ["ViewerCertificate:", "  CloudFrontDefaultCertificate: true"],
    ["ViewerCertificate:", '  CloudFrontDefaultCertificate: "true"'],
    ["ViewerCertificate:", "  CloudFrontDefaultCertificate: true", "  MinimumProtocolVersion: TLSv1"],
  ];
  for (const lines of cases) {
    const site = extractDistribution(lines);
    assert.deepEqual(skippedIds(site), ["CKV_AWS_174"], lines.join(" "));
    assert.ok(site.Metadata.checkov.skip[0].comment);
  }
});

test("独自ドメインの配信と、証明書を判定できない配信は、CKV_AWS_174の対象に残す", () => {
  const cases = [
    ["ViewerCertificate:", "  AcmCertificateArn: !Ref Cert", "  MinimumProtocolVersion: TLSv1"],
    ["ViewerCertificate:", "  AcmCertificateArn: !Ref Cert"],
    ["ViewerCertificate:", "  CloudFrontDefaultCertificate: false", "  AcmCertificateArn: !Ref Cert"],
    ["ViewerCertificate: ${self:custom.viewerCertificate}"],
    ["ViewerCertificate: !If [HasDomain, { AcmCertificateArn: x }, { CloudFrontDefaultCertificate: true }]"],
  ];
  for (const lines of cases) assert.equal(extractDistribution(lines).Metadata, undefined, lines.join(" "));
  assert.equal(extract({ resources: { Resources: { B: { Type: "AWS::S3::Bucket" } } } }).B.Metadata, undefined);
  assert.equal(extract({ resources: { Resources: { D: { Type: "AWS::CloudFront::Distribution" } } } }).D.Metadata, undefined);
});

test("参照側が書いたMetadataと除外は、残す", () => {
  const own = ["Metadata:", "  Note: x", "  checkov:", "    skip:", "      - id: CKV_AWS_34", "        comment: 理由"];
  const site = extractDistribution([], own);
  assert.equal(site.Metadata.Note, "x");
  assert.deepEqual(skippedIds(site), ["CKV_AWS_34", "CKV_AWS_174"]);
  assert.equal(site.Metadata.checkov.skip[0].comment, "理由");
});

test("対象ファイルが無ければ、警告してスキップし、空のテンプレートを書く（#2649）", () => {
  const { execFileSync } = require("node:child_process");
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "iac-")), "template.json");
  const stdout = execFileSync(process.execPath,
    [path.join(__dirname, "extract-cfn-from-serverless.js"), out, "no-such-serverless.yml"],
    { encoding: "utf8", env: { ...process.env, NODE_PATH: path.join(__dirname, "..", "node_modules") } });
  assert.match(stdout, /::warning::no-such-serverless\.ymlが無いため/);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")).Resources, {});
});
