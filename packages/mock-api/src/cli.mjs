#!/usr/bin/env node
import { startMockServer, DEFAULT_PORT, DEFAULT_HOST } from "./server.mjs";
import { DEMO_TOKEN } from "./data.mjs";

const HELP = `WeVora mock API ${DEFAULT_HOST}:${DEFAULT_PORT}

用法:
  npm run mock -- [--port 5199] [--tier pro|free] [--token wevora_demo_token]
  npm run mock -- --help

这是合成数据开发服务器，不是官方 WeVora API。
只绑定 127.0.0.1；token 仅用于本地演示，切勿复用到真实服务。
`;

function parseArgs(argv) {
  const options = { port: DEFAULT_PORT, tier: "pro", token: DEMO_TOKEN, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") { options.help = true; continue; }
    if (arg === "--port" || arg === "--tier" || arg === "--token") {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${arg} 需要一个值`);
      if (arg === "--port") options.port = Number(value);
      if (arg === "--tier") options.tier = value;
      if (arg === "--token") options.token = value;
      continue;
    }
    const eq = /^--(port|tier|token)=(.+)$/.exec(arg);
    if (eq) {
      if (eq[1] === "port") options.port = Number(eq[2]);
      if (eq[1] === "tier") options.tier = eq[2];
      if (eq[1] === "token") options.token = eq[2];
      continue;
    }
    throw new Error(`未知参数：${arg}`);
  }
  if (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535) {
    throw new Error("--port 必须是 0~65535 的整数");
  }
  if (options.tier !== "free" && options.tier !== "pro") throw new Error("--tier 只能是 free 或 pro");
  return options;
}

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`wevora-mock-api: ${error.message}\n\n${HELP}`);
  process.exit(1);
}
if (options.help) {
  console.log(HELP);
  process.exit(0);
}

let running;
try {
  running = await startMockServer(options);
} catch (error) {
  console.error(`wevora-mock-api: 无法启动：${error.message}`);
  process.exit(1);
}
console.log(`WeVora mock API listening on ${running.url} (tier=${running.tier})`);
console.log(`Demo bearer token: ${running.token}  # 仅用于本地 mock，不是官方 token`);
console.log("合成数据；Ctrl+C 停止。");

let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  await running.close();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
