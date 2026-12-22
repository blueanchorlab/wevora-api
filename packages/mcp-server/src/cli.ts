#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WevoraClient, WevoraConfigError } from "wevora-agent-sdk";
import { createWevoraServer } from "./server.js";
import { SERVER_NAME, VERSION } from "./version.js";

/**
 * --mock：零配置合成数据模式（不读微信、不需要 Token、只监听 127.0.0.1）。
 *
 * 内部启动 wevora-mock-api（与仓库里 `npm run mock` 同一套合成数据），
 * 然后照常以 stdio 提供 14 个 MCP 工具。用于目录试用、CI 与客户端联调；
 * 真实数据场景仍走 WEVORA_API_TOKEN。
 */
const useMock = process.argv.includes("--mock");
const wantHelp = process.argv.includes("--help") || process.argv.includes("-h");

const HELP = `WeVora MCP server (stdio)

用法:
  wevora-mcp                连接本机官方 WeVora API（需要 WEVORA_API_TOKEN）
  wevora-mcp --mock         合成数据模式（不读微信、不需要 Token，仅 127.0.0.1）
  wevora-mcp --help

环境变量:
  WEVORA_API_TOKEN   从官方 WeVora API 应用复制的本机 Token（--mock 时可省略）
  WEVORA_API_URL     本机 API 地址，默认 http://127.0.0.1:5033（macOS 官方版默认 5034）
  WEVORA_TIMEOUT_MS  请求超时毫秒，1~600000，默认 30000
`;

if (wantHelp) {
  process.stdout.write(HELP);
  process.exit(0);
}

function fail(message: string): never {
  console.error(`${SERVER_NAME}: ${message}`);
  process.exit(1);
}

function parseTimeout(raw: string | undefined): number | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 1 || value > 600_000) {
    fail("WEVORA_TIMEOUT_MS 必须是 1 到 600000 之间的整数（毫秒）");
  }
  return value;
}

let client: WevoraClient;
/** @type {{ close: () => Promise<void> } | null} */
let mockRunning: { close: () => Promise<void> } | null = null;

if (useMock) {
  try {
    // 动态导入：只有 --mock 时才加载 mock 依赖；真实模式不产生额外开销。
    // @ts-ignore wevora-mock-api 是纯 .mjs 包，不带类型声明
    const mod = await import("wevora-mock-api/src/server.mjs");
    mockRunning = await mod.startMockServer({ port: 0, tier: "pro" });
    const running = mockRunning as unknown as { url: string; token: string };
    client = new WevoraClient({ baseUrl: running.url, token: running.token });
    console.error(`${SERVER_NAME} ${VERSION} 已启动合成数据模式（--mock）：API=${running.url}；不读取微信数据。`);
  } catch (error) {
    fail(`无法启动 --mock 合成数据服务：${error instanceof Error ? error.message : String(error)}（请确认已安装 wevora-mock-api 依赖）`);
  }
} else {
  const token = process.env.WEVORA_API_TOKEN?.trim();
  if (!token) {
    fail("缺少环境变量 WEVORA_API_TOKEN。请从官方 WeVora API 应用复制本机 Token，写入 MCP 配置的 env；不要把 Token 提交到 Git。想先试用可加 --mock。");
  }

  try {
    client = new WevoraClient({
      baseUrl: process.env.WEVORA_API_URL?.trim() || undefined,
      token,
      timeoutMs: parseTimeout(process.env.WEVORA_TIMEOUT_MS),
    });
  } catch (error) {
    fail(error instanceof WevoraConfigError ? error.message : `初始化失败：${error instanceof Error ? error.message : String(error)}`);
  }
}

const server = createWevoraServer(client!);

try {
  await server.connect(new StdioServerTransport());
  console.error(`${SERVER_NAME} ${VERSION} 已通过 stdio 连接；API=${client!.baseUrl}${useMock ? "（mock）" : ""}`);
} catch (error) {
  fail(`MCP stdio 启动失败：${error instanceof Error ? error.message : String(error)}`);
}

const close = async () => {
  try { await server.close(); } catch { /* ignore close errors while shutting down */ }
  if (mockRunning) {
    try { await mockRunning.close(); } catch { /* ignore */ }
  }
  process.exit(0);
};
process.on("SIGINT", close);
process.on("SIGTERM", close);
