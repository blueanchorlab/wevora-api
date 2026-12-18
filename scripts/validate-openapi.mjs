#!/usr/bin/env node
/**
 * Lightweight contract linter (no network, no external OpenAPI validator):
 * - parses the YAML
 * - checks required metadata, auth defaults and loopback-only servers
 * - checks operationIds and that every $ref resolves
 * - checks required fields exist in declared properties
 * - rejects `nullable` (OpenAPI 3.1 uses JSON Schema type arrays)
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const specPath = resolve(root, "spec", "openapi.yaml");
let spec;
try {
  spec = YAML.parse(readFileSync(specPath, "utf8"));
} catch (error) {
  console.error(`OpenAPI YAML 解析失败：${error.message}`);
  process.exit(1);
}

const errors = [];
const fail = (message) => errors.push(message);
const expectedPaths = [
  "/health",
  "/api/v1/health",
  "/api/v1/features",
  "/api/v1/sessions",
  "/api/v1/messages",
  "/api/v1/search",
  "/api/v1/contacts",
  "/api/v1/contacts/{wxid}",
  "/api/v1/group-members",
  "/api/v1/profile",
  "/api/v1/media/{md5}",
  "/api/v1/media/{talker}/files/{fileName}",
  "/api/v1/export",
  "/api/v1/stats",
  "/api/v1/sns",
  "/api/v1/sns/stats",
  "/api/v1/push/messages",
];

if (!String(spec?.openapi || "").startsWith("3.1.")) fail(`openapi 必须是 3.1.x，实际是 ${spec?.openapi}`);
if (!spec?.info?.title || !spec?.info?.version) fail("info.title / info.version 缺失");
if (spec?.info?.license?.identifier !== "Apache-2.0") fail("info.license.identifier 应为 Apache-2.0");
if (!spec?.info?.externalDocs?.url?.startsWith("https://wevora.me/")) fail("info.externalDocs 应指向官网 wevora.me");
if (!Array.isArray(spec?.servers) || !spec.servers.length) fail("servers 缺失");
for (const server of spec?.servers || []) {
  let host;
  try { host = new URL(server.url).hostname; } catch { fail(`servers URL 无效：${server.url}`); continue; }
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(host)) fail(`servers 只能指向回环地址：${server.url}`);
}
if (spec?.security?.[0]?.bearerAuth === undefined) fail("根级 security 应默认要求 bearerAuth");
if (!spec?.components?.securitySchemes?.bearerAuth) fail("缺少 bearerAuth securityScheme");
if (spec?.components?.securitySchemes?.bearerAuth?.scheme !== "bearer") fail("bearerAuth.scheme 应为 bearer");
if (spec?.paths?.["/health"]?.get?.security?.length !== 0) fail("/health 必须显式 security: [] 且免鉴权");
for (const path of Object.keys(spec?.components?.paths || {})) {
  if (!(path in (spec.paths || {}))) fail(`components.paths 中的 ${path} 未在 paths 中引用`);
}

const operationIds = new Set();
const methods = new Set(["get", "put", "post", "delete", "patch", "head", "options", "trace"]);
let operationCount = 0;
for (const [path, item] of Object.entries(spec?.paths || {})) {
  if (!expectedPaths.includes(path)) fail(`未列入契约检查清单的 path：${path}`);
  for (const key of Object.keys(item || {})) {
    if (key.startsWith("x-") || key === "parameters" || key === "$ref" || key === "summary" || key === "description") continue;
    if (!methods.has(key)) fail(`不支持的 path item 字段：${path} ${key}`);
  }
  for (const method of ["get", "put", "post", "delete", "patch"]) {
    const operation = item?.[method];
    if (!operation) continue;
    operationCount += 1;
    if (method !== "get") fail(`只读契约不应包含 ${method.toUpperCase()} ${path}`);
    if (!operation.operationId) fail(`${method} ${path} 缺少 operationId`);
    else if (operationIds.has(operation.operationId)) fail(`operationId 重复：${operation.operationId}`);
    else operationIds.add(operation.operationId);
    if (!operation.summary) fail(`${method} ${path} 缺少 summary`);
    if (!operation.responses || !operation.responses["200"]) fail(`${method} ${path} 缺少 200 response`);
    if (!Array.isArray(operation.tags) || !operation.tags.length) fail(`${method} ${path} 缺少 tags`);
  }
}
for (const path of expectedPaths) if (!spec?.paths?.[path]) fail(`契约缺少 path：${path}`);
if (operationCount !== expectedPaths.length) fail(`预期 ${expectedPaths.length} 个 GET operation，实际 ${operationCount}`);

/* Traverse the parsed document, resolve $refs and check schema requirements. */
const rootDoc = spec;
function resolvePointer(ref) {
  if (typeof ref !== "string" || !ref.startsWith("#/")) return undefined;
  let current = rootDoc;
  for (const rawPart of ref.slice(2).split("/")) {
    const part = rawPart.replace(/~1/g, "/").replace(/~0/g, "~");
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }
  return current;
}

const refs = new Set();
function walk(value, path = "$") {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((child, index) => walk(child, `${path}[${index}]`));
    return;
  }
  if (Object.prototype.hasOwnProperty.call(value, "nullable")) fail(`不允许 OpenAPI 3.0 的 nullable：${path}`);
  if (typeof value.$ref === "string") {
    refs.add(value.$ref);
    if (resolvePointer(value.$ref) === undefined) fail(`$ref 无法解析：${path} -> ${value.$ref}`);
  }
  if (Array.isArray(value.required) && value.properties && typeof value.properties === "object") {
    for (const requiredName of value.required) {
      if (!Object.prototype.hasOwnProperty.call(value.properties, requiredName)) {
        fail(`required 字段 ${requiredName} 不在 ${path}.properties 中`);
      }
    }
  }
  for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`);
}
walk(spec);

if (/\bpro\.favorites\b|\/favorites\b/.test(readFileSync(specPath, "utf8"))) fail("契约不应承诺尚未提供的收藏端点");

if (errors.length) {
  console.error(`OpenAPI contract lint FAILED (${errors.length}):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
const schemas = Object.keys(spec.components?.schemas || {}).length;
console.log(`OpenAPI contract OK: ${operationCount} GET operations, ${refs.size} refs checked, ${schemas} schemas, ${Object.keys(spec.paths).length} paths.`);
