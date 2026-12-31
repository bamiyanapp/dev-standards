"use strict";

// serverless.ymlから、CloudFormationの静的検査ツールへ渡すテンプレートを取り出す（issue #1614）。
// `serverless package`は、${aws:accountId}の解決にAWS認証が要るため、CIの検査では使えない。
// そのため、次の2つを集めて、1つのテンプレートにする。
//   - resources.Resources（そのまま）
//   - provider.iam.role.statements（合成したAWS::IAM::Roleのインラインポリシーとして）
// CloudFrontの標準の証明書を使う配信は、TLSの検査（CKV_AWS_174）の対象から除く（issue #1882）。
// !Ref等のタグは、{ "Ref": ... }・{ "Fn::...": ... }の形に直す。Serverlessの${...}変数は解決しない。
//
// 使い方: node extract-cfn-from-serverless.js <出力先.json> <serverless.yml>...
// js-yamlは呼び出し側が用意する（NODE_PATHで解決する）。

const fs = require("node:fs");
const { buildSchema } = require("./check-dynamodb-protection.js");

// { "!Ref": x } → { "Ref": x }、{ "!GetAtt": x } → { "Fn::GetAtt": x }
function normalize(value) {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0].startsWith("!")) {
      const tag = keys[0].slice(1);
      return { [tag === "Ref" || tag === "Condition" ? tag : `Fn::${tag}`]: normalize(value[keys[0]]) };
    }
    return Object.fromEntries(keys.map((k) => [k, normalize(value[k])]));
  }
  return value;
}

const DEFAULT_CERTIFICATE_SKIP = {
  id: "CKV_AWS_174",
  comment: "CloudFrontの標準の証明書では、AWSがTLSの最小バージョンを固定し、設定で変えられない",
};

// 標準の証明書（*.cloudfront.net）を使う配信か。${...}変数や!Ifで証明書を判定できないときは、falseを返し、検査に残す
function usesDefaultCertificate(resource) {
  if (resource?.Type !== "AWS::CloudFront::Distribution") return false;
  const config = resource.Properties?.DistributionConfig;
  if (!config || typeof config !== "object") return false;
  const certificate = config.ViewerCertificate ?? null;
  return certificate === null || String(certificate.CloudFrontDefaultCertificate) === "true";
}

// checkovの標準の除外（Metadata.checkov.skip）を付ける。元のMetadataと除外は残す
function skipUnfixableTlsCheck(resource) {
  if (!usesDefaultCertificate(resource)) return resource;
  const checkov = resource.Metadata?.checkov;
  const skip = [...(checkov?.skip ?? []), DEFAULT_CERTIFICATE_SKIP];
  return { ...resource, Metadata: { ...resource.Metadata, checkov: { ...checkov, skip } } };
}

function extract(doc, prefix = "") {
  const resources = {};
  for (const [id, res] of Object.entries(doc?.resources?.Resources ?? {})) {
    resources[`${prefix}${id}`] = skipUnfixableTlsCheck(normalize(res));
  }
  const statements = doc?.provider?.iam?.role?.statements;
  if (Array.isArray(statements) && statements.length > 0) {
    resources[`${prefix}ProviderRole`] = {
      Type: "AWS::IAM::Role",
      Properties: {
        AssumeRolePolicyDocument: {
          Version: "2012-10-17",
          Statement: [{ Effect: "Allow", Principal: { Service: "lambda.amazonaws.com" }, Action: "sts:AssumeRole" }],
        },
        Policies: [{ PolicyName: "provider-iam", PolicyDocument: { Version: "2012-10-17", Statement: normalize(statements) } }],
      },
    };
  }
  return resources;
}

function main(argv) {
  const [out, ...files] = argv;
  if (!out || files.length === 0) {
    console.error("使い方: node extract-cfn-from-serverless.js <出力先.json> <serverless.yml>...");
    process.exit(2);
  }
  const yaml = require("js-yaml");
  const schema = buildSchema(yaml);
  const Resources = {};
  // 対象ファイルが無いリポジトリでは、警告してスキップする（issue #2649）。
  // 既定で有効になったIaC検査が、対象の無い参照側で失敗しないようにする
  const existing = files.filter((file) => {
    if (fs.existsSync(file)) return true;
    console.log(`::warning::${file}が無いため、IaCの静的検査の対象から外してスキップします`);
    return false;
  });
  existing.forEach((file, i) => {
    const doc = yaml.load(fs.readFileSync(file, "utf8"), { schema });
    Object.assign(Resources, extract(doc, existing.length > 1 ? `F${i}` : ""));
  });
  fs.writeFileSync(out, JSON.stringify({ AWSTemplateFormatVersion: "2010-09-09", Resources }, null, 2));
  console.log(`${Object.keys(Resources).length}件のリソースを${out}へ書き出しました`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { extract, normalize };
