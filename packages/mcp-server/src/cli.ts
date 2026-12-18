#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WevoraClient, WevoraConfigError } from "wevora-agent-sdk";
import { createWevoraServer } from "./server.js";
import { SERVER_NAME, VERSION } from "./version.js";

function fail(message: string): never {
  console.error(`${SERVER_NAME}: ${message}`);
  process.exit(1);
}

function parseTimeout(raw: string | undefined): number | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 1 || value > 600_000) {
    fail("WEVORA_TIMEOUT_MS 必须是 1~600000 的整数（毫秒）");
  }
  return value;
}

const token = process.env.WEVORA_API_TOKEN?.trim();
if (!token) {
  fail("缺少环境变量 WEVORA_API_TOKEN。请从官方 WeVora API 应用复制本机 Token，写入 MCP 配置的 env；不要把 Token 提交到 Git。");
}

let client: WevoraClient;
try {
  client = new WevoraClient({
    baseUrl: process.env.WEVORA_API_URL?.trim() || undefined,
    token,
    timeoutMs: parseTimeout(process.env.WEVORA_TIMEOUT_MS),
  });
} catch (error) {
  fail(error instanceof WevoraConfigError ? error.message : `初始化失败：${error instanceof Error ? error.message : String(error)}`);
}

const server = createWevoraServer(client);

try {
  await server.connect(new StdioServerTransport());
  console.error(`${SERVER_NAME} ${VERSION} 已通过 stdio 连接；API=${client.baseUrl}`);
} catch (error) {
  fail(`MCP stdio 启动失败：${error instanceof Error ? error.message : String(error)}`);
}

const close = async () => {
  try { await server.close(); } catch { /* ignore close errors while shutting down */ }
  process.exit(0);
};
process.on("SIGINT", close);
process.on("SIGTERM", close);
