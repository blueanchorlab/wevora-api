import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { WevoraClient } from "../packages/sdk-ts/dist/index.js";
import { createWevoraServer } from "../packages/mcp-server/dist/index.js";
import { startMockServer } from "../packages/mock-api/src/server.mjs";
import { IMAGE_MD5 } from "../packages/mock-api/src/data.mjs";

let proServer;
let freeServer;
let proClient;
let proMcp;
let freeClient;
let freeMcp;
let proServerConnection;
let freeServerConnection;

async function connectMcp(client) {
  const server = createWevoraServer(client);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const mcp = new Client({ name: "wevora-agent-kit-tests", version: "0.1.0" });
  await mcp.connect(clientTransport);
  return { server, mcp };
}

function textJson(result) {
  const text = result.content.find((block) => block.type === "text")?.text;
  assert.equal(typeof text, "string");
  return JSON.parse(text);
}

before(async () => {
  proServer = await startMockServer({ port: 0 });
  freeServer = await startMockServer({ port: 0, tier: "free" });
  proClient = new WevoraClient({ baseUrl: proServer.url, token: proServer.token, timeoutMs: 5000 });
  freeClient = new WevoraClient({ baseUrl: freeServer.url, token: freeServer.token, timeoutMs: 5000 });
  const proConnected = await connectMcp(proClient);
  proServerConnection = proConnected.server;
  proMcp = proConnected.mcp;
  const freeConnected = await connectMcp(freeClient);
  freeServerConnection = freeConnected.server;
  freeMcp = freeConnected.mcp;
});

after(async () => {
  await Promise.allSettled([proMcp?.close(), freeMcp?.close(), proServerConnection?.close(), freeServerConnection?.close()]);
  await Promise.all([proServer.close(), freeServer.close()]);
});

test("tools/list exposes 14 namespaced, read-only tools with schemas", async () => {
  const { tools } = await proMcp.listTools();
  assert.equal(tools.length, 14);
  const names = tools.map((tool) => tool.name);
  assert.deepEqual(names, [
    "wevora_health", "wevora_status", "wevora_features", "wevora_list_sessions",
    "wevora_get_messages", "wevora_search_messages", "wevora_list_contacts",
    "wevora_get_group_members", "wevora_get_profile", "wevora_get_media",
    "wevora_export_conversation", "wevora_get_stats", "wevora_get_sns", "wevora_get_sns_stats",
  ]);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.ok(tool.description.length > 10);
  }
  assert.deepEqual(tools.find((tool) => tool.name === "wevora_get_messages").inputSchema.required, ["wxid"]);
});

test("basic tools call the local API and return readable results", async () => {
  const health = await proMcp.callTool({ name: "wevora_health", arguments: {} });
  assert.notEqual(health.isError, true);
  assert.equal(textJson(health).db.connected, true);

  const status = await proMcp.callTool({ name: "wevora_status", arguments: {} });
  assert.equal(textJson(status).data.plan.tier, "pro");

  const features = await proMcp.callTool({ name: "wevora_features", arguments: {} });
  assert.ok(textJson(features).data.pro.every((item) => item.unlocked === true));

  const sessions = await proMcp.callTool({ name: "wevora_list_sessions", arguments: { limit: 2, type: "person" } });
  const sessionsJson = textJson(sessions);
  assert.equal(sessionsJson.data.length, 1);
  assert.equal(sessionsJson.data[0].wxid, "wxid_demo_alice");

  const messages = await proMcp.callTool({ name: "wevora_get_messages", arguments: { wxid: "wxid_demo_alice", limit: 10 } });
  assert.equal(textJson(messages).parsedCount, 2);

  const contacts = await proMcp.callTool({ name: "wevora_list_contacts", arguments: { keyword: "Alice" } });
  assert.ok(textJson(contacts).data.some((contact) => contact.username === "wxid_demo_alice"));

  const members = await proMcp.callTool({ name: "wevora_get_group_members", arguments: { wxid: "demo_room_42@chatroom" } });
  assert.equal(textJson(members).count, 3);

  const profile = await proMcp.callTool({ name: "wevora_get_profile", arguments: { avatar: false } });
  assert.equal(textJson(profile).data.wxid, "wxid_demo_self");
  assert.equal(textJson(profile).data.avatar, undefined);

  const search = await proMcp.callTool({ name: "wevora_search_messages", arguments: { keyword: "周会", wxid: "wxid_demo_alice" } });
  assert.equal(textJson(search).count, 1);

  const global = await proMcp.callTool({ name: "wevora_search_messages", arguments: { keyword: "周会", perSession: 2 } });
  assert.ok(textJson(global).count >= 1);
});

test("media is returned as an MCP image content block; export/statistics/Moments are structured", async () => {
  const media = await proMcp.callTool({ name: "wevora_get_media", arguments: { md5: IMAGE_MD5 } });
  assert.notEqual(media.isError, true);
  const imageBlock = media.content.find((block) => block.type === "image");
  assert.ok(imageBlock);
  assert.equal(imageBlock.mimeType, "image/png");
  assert.deepEqual([...Buffer.from(imageBlock.data, "base64").subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(media.content.some((block) => block.type === "text" && block.text.includes("未上传到云端")));

  const exported = await proMcp.callTool({ name: "wevora_export_conversation", arguments: { wxid: "wxid_demo_alice", format: "md", limit: 10 } });
  assert.notEqual(exported.isError, true);
  assert.match(exported.content[0].text, /^# 会话记录：/);
  const exportedJson = await proMcp.callTool({ name: "wevora_export_conversation", arguments: { wxid: "wxid_demo_alice", limit: 10 } });
  assert.equal(textJson(exportedJson).count, 4);

  const stats = await proMcp.callTool({ name: "wevora_get_stats", arguments: { wxid: "wxid_demo_alice" } });
  assert.equal(textJson(stats).messages.total, 4);
  const sns = await proMcp.callTool({ name: "wevora_get_sns", arguments: { limit: 2 } });
  assert.equal(textJson(sns).data.length, 2);
  const snsStats = await proMcp.callTool({ name: "wevora_get_sns_stats", arguments: {} });
  assert.equal(textJson(snsStats).data.total, 3);
});

test("Community users get actionable PRO_REQUIRED tool errors while free tools still work", async () => {
  const basic = await freeMcp.callTool({ name: "wevora_list_sessions", arguments: { limit: 1 } });
  assert.notEqual(basic.isError, true);
  const gated = await freeMcp.callTool({ name: "wevora_export_conversation", arguments: { wxid: "wxid_demo_alice" } });
  assert.equal(gated.isError, true);
  const text = gated.content[0].text;
  assert.match(text, /PRO_REQUIRED/);
  assert.match(text, /WeVora Pro/);
  assert.match(text, /utm_source=mcp/);
  assert.equal(text.includes(freeServer.token), false);
  const gatedSns = await freeMcp.callTool({ name: "wevora_get_sns", arguments: {} });
  assert.equal(gatedSns.isError, true);
});

test("bad inputs do not crash: missing arguments and unknown tools return tool errors", async () => {
  const missing = await proMcp.callTool({ name: "wevora_get_messages", arguments: {} });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /缺少必填字符串参数 wxid/);
  const unknown = await proMcp.callTool({ name: "no_such_tool", arguments: {} });
  assert.equal(unknown.isError, true);
  assert.match(unknown.content[0].text, /未知工具/);
  const badType = await proMcp.callTool({ name: "wevora_list_sessions", arguments: { limit: "oops" } });
  assert.equal(badType.isError, true);
  assert.match(badType.content[0].text, /必须是整数/);
});

test("MCP server never writes protocol output on stdout except MCP messages; missing CLI token fails clearly", async () => {
  const cli = fileURLToPath(new URL("../packages/mcp-server/dist/cli.js", import.meta.url));
  const env = { ...process.env };
  delete env.WEVORA_API_TOKEN;
  const result = spawnSync(process.execPath, [cli], { env, encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /缺少环境变量 WEVORA_API_TOKEN/);
  assert.equal(result.stdout, "");
});

test("wrong-token errors are human-readable and do not echo the secret", async () => {
  const wrong = new WevoraClient({ baseUrl: proServer.url, token: "super-secret-wrong", timeoutMs: 5000 });
  const { server, mcp } = await connectMcp(wrong);
  try {
    const result = await mcp.callTool({ name: "wevora_status", arguments: {} });
    assert.equal(result.isError, true);
    const text = result.content[0].text;
    assert.match(text, /INVALID_TOKEN/);
    assert.match(text, /WEVORA_API_TOKEN/);
    assert.equal(text.includes("super-secret-wrong"), false);
  } finally {
    await mcp.close().catch(() => {});
    await server.close().catch(() => {});
  }
});

