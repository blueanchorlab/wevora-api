import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

/**
 * 端到端验证发布形态：`node packages/mcp-server/dist/cli.js --mock`
 * 走真实 stdio 握手（不是 in-memory），确认：
 *   1) 不需要 WEVORA_API_TOKEN 也能启动；
 *   2) 14 个工具都在；
 *   3) 合成数据能真正返回（health / sessions）。
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "packages", "mcp-server", "dist", "cli.js");

function textOf(result) {
  const block = result.content?.find((item) => item.type === "text");
  assert.equal(typeof block?.text, "string", "工具应返回文本内容");
  return block.text;
}

test("cli --mock: stdio 握手、14 工具、合成数据可用", async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cli, "--mock"],
    stderr: "pipe",
  });
  const client = new Client({ name: "wevora-cli-mock-test", version: "0.1.0" });

  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 14, "应暴露 14 个只读工具");
    assert.ok(tools.every((tool) => tool.name.startsWith("wevora_")), "工具名应带 wevora_ 前缀");

    const health = await client.callTool({ name: "wevora_health", arguments: {} });
    const healthJson = JSON.parse(textOf(health));
    assert.equal(healthJson.status, "ok", "合成 API 的 health 应为 ok");

    const sessions = await client.callTool({ name: "wevora_list_sessions", arguments: { limit: 3 } });
    const sessionsJson = JSON.parse(textOf(sessions));
    const list = Array.isArray(sessionsJson.data) ? sessionsJson.data : [];
    assert.ok(list.length > 0, "合成数据应包含会话");
  } finally {
    await client.close();
  }
});

test("cli --help: 打印用法且不启动服务", () => {

  const result = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8", timeout: 20000 });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /--mock/);
  assert.match(result.stdout, /WEVORA_API_TOKEN/);
});


