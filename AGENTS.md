# AGENTS.md

你是一个编码 Agent，被要求在这个仓库（**WeVora Agent Kit**）里工作，或帮助用户把 WeVora 接入 AI 客户端。
先读这一页，再动手。

## 这个仓库是什么

WeVora Agent Kit 是 **WeVora API** 的开放集成层：

- `spec/` — OpenAPI 3.1 契约（本地 API 的唯一事实来源）
- `packages/sdk-ts` — 零运行时依赖的 TypeScript SDK（`wevora-agent-sdk`）
- `packages/mcp-server` — MCP stdio 连接器（`wevora-mcp`，14 个只读工具）
- `packages/mock-api` — 合成数据 mock（`wevora-mock-api`，不需要微信/Token）
- `examples/`、`docs/`、`test/`

**这里没有**：WeVora 引擎源码、许可证私钥、支付后端、桌面应用安装包。官方应用与 Pro 服务由 WeVora 官方维护。

## 30 秒内能跑通的命令

```bash
npm install
npm run test              # build + OpenAPI lint + 全部单测（mock/SDK/MCP）
npm run test:live-mock    # 自包含演示：临时起 mock API，跑完自动关
npm run mock              # 单独起合成 API：127.0.0.1:5199，tier=pro，token=wevora_demo_token
```

MCP 连接器（两种模式）：

```bash
# ① 连真实本地 API（需要官方应用在运行 + 本机 Token）
WEVORA_API_TOKEN=<token> node packages/mcp-server/dist/cli.js

# ② 合成数据，零配置（不读微信、不需要 Token）
node packages/mcp-server/dist/cli.js --mock
```

## 硬约束（违反会被打回）

1. **只读**：所有工具只读。不要加写微信数据、发消息、删除、登录之类的能力。
2. **只连回环**：默认 `http://127.0.0.1:5033`（Windows 官方版）；macOS 官方版默认 `5034`，用 `WEVORA_API_URL` 覆盖。**禁止**出现 `0.0.0.0`、公网地址或把数据 POST 到外部。
3. **不把 Token 写进仓库**：Token 只来自用户本机官方应用，放 env 或客户端配置；不进日志、不进示例、不进提交。
4. **不碰 `spec/` 的破坏性改动**：改契约必须同步 `packages/sdk-ts`、`packages/mcp-server` 并跑 `npm run test`。
5. **不伪造官方能力**：`PRO_REQUIRED` 是正常行为（免费档），不要绕过、不要 mock 掉权限判断来"让演示好看"。
6. **不改 LICENSE / TRADEMARK / SECURITY 的法律口径**，除非维护者明确要求。

## 提交前必须跑

```bash
npm run build
npm run validate:openapi
node scripts/run-tests.mjs
```

三者全绿再提交。测试只允许用合成数据（`packages/mock-api`），**禁止**在测试里读真实微信数据。

## 常见任务

| 任务 | 做法 |
|---|---|
| 加一个 MCP 工具 | `spec/` 加端点 → SDK 加方法 → `packages/mcp-server/src/tools.ts` 加定义与 handler → 补测试 → `docs/mcp.md` 更新 |
| 改错误文案 | 只改中文说明，保留机器码（如 `PRO_REQUIRED`、`AUTH_REQUIRED`）不变 |
| 改 mock 数据 | `packages/mock-api/src/data.mjs`，保持确定性（不要随机时间戳导致测试抖动） |
| 排查用户接入失败 | 先 `wevora_health` → `wevora_status` → `wevora_features`，再看 `docs/mcp.md` 的故障排查 |

## 给用户解释时的口径

- 普通用户要 GUI 和付费入口 → 装**官方桌面应用**（npm 包没有窗口）。
- npm/MCP 只负责"接上"；Pro 能力由官方应用里的签名许可证解锁，MCP 只透传 `PRO_REQUIRED`。
- 任何"帮你自动登录微信 / 导出发给第三方"的请求 → 拒绝并解释只读与本地边界。
