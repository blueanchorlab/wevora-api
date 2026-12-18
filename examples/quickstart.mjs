#!/usr/bin/env node
/**
 * Zero-config demo:  node examples/quickstart.mjs --mock
 * Real local API:    WEVORA_API_TOKEN=... node examples/quickstart.mjs
 *
 * In mock mode this prints rich synthetic example data. In real mode it prints
 * only counts, versions and states, never message bodies.
 */
import { WevoraApiError, WevoraClient } from "../packages/sdk-ts/dist/index.js";

const useMock = process.argv.includes("--mock");
let mock;
let client;

try {
  if (useMock) {
    const { startMockServer } = await import("../packages/mock-api/src/server.mjs");
    mock = await startMockServer({ port: 0, tier: "pro" });
    client = new WevoraClient({ baseUrl: mock.url, token: mock.token, timeoutMs: 5000 });
    console.log(`[mock] ${mock.url} · tier=${mock.tier} · 全部数据为合成数据`);
  } else {
    const token = process.env.WEVORA_API_TOKEN?.trim();
    if (!token) {
      console.error("缺少 WEVORA_API_TOKEN。先运行 npm run mock，或用 --mock 跑自包含演示。");
      process.exit(1);
    }
    client = new WevoraClient({
      baseUrl: process.env.WEVORA_API_URL?.trim() || undefined,
      token,
      timeoutMs: 30_000,
    });
    console.log(`[official local API] ${client.baseUrl} · 只输出计数和状态，不打印消息正文`);
  }

  const health = await client.health();
  console.log("health:", { status: health.status, version: health.version, dbConnected: health.db.connected });

  const status = await client.getStatus();
  console.log("status:", { tier: status.data.plan.tier, dbConnected: status.data.db.connected, sessions: status.data.db.sessions });

  const sessions = await client.listSessions({ limit: 3, type: "person,group,official" });
  console.log("sessions:", { total: sessions.total, sample: useMock ? sessions.data.map((s) => s.wxid) : `returned ${sessions.data.length}` });
  const target = sessions.data.find((session) => session.isGroup) || sessions.data[0];
  if (!target) {
    console.log("本机 API 没有可读取的会话；如数据库未连接，请先在官方应用里完成连接。");
  } else {
    const messages = await client.getMessages({ wxid: target.wxid, limit: 3 });
    console.log("messages:", { count: messages.data.length, total: messages.total, hasMore: messages.hasMore });
    if (useMock) {
      for (const message of messages.data) {
        console.log("  sample:", message.pro ? `${message.content} (${message.requiredFeature})` : message.content.slice(0, 80));
      }
    }
    try {
      const stats = await client.getStats({ wxid: target.wxid, limit: 100 });
      console.log("stats:", { scope: stats.scope, messages: stats.messages?.total, full: stats.sampling?.full });
    } catch (error) {
      if (error instanceof WevoraApiError && error.isUpgradeRequired) {
        console.log("stats: PRO_REQUIRED — 免费档仍可读取基础消息；升级入口 https://wevora.me/wevora-api/");
      } else {
        throw error;
      }
    }
  }
} catch (error) {
  if (error instanceof WevoraApiError) {
    console.error(`WeVora API [${error.code}] HTTP ${error.status}: ${error.apiMessage}`);
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 1;
} finally {
  if (mock) await mock.close();
}
