# 给 AI Agent 的接入说明（docs/for-ai-agents.md）

> 这份文档是写给**执行任务的 Agent**，不是营销页。目标是让 Agent 在 2 分钟内完成接入或明确告诉用户缺哪一步。

## 1. 先判断该走哪条路

| 用户的意图 | 走法 |
|---|---|
| 想先看看能做什么（没装 WeVora 应用 / 没有 Token） | **合成数据模式**：`node packages/mcp-server/dist/cli.js --mock` |
| 已装官方桌面应用，想接 Claude / Cursor / DSH 等 | **真实模式**：在客户端配置里写 `WEVORA_API_TOKEN`，命令用 `npx -y wevora-mcp@0.1.0` |
| 要在脚本里调用（Node/TS） | 用 `wevora-agent-sdk`，`new WevoraClient({ token })` |
| 要付款解锁 Pro | **不要在这里找**：只能打开官方桌面应用 → 订阅页付款 → 回到应用刷新授权 |

**npm 包没有 GUI，也没有支付页面。** 如果用户问"哪里开通 Pro"，答案永远是"官方桌面应用"。

## 2. 真实模式的最小步骤

1. 确认官方应用在跑：`wevora_health` 应返回 `ok:true`（走 `GET /api/v1/health`；注意根路径是 `/health`）。
2. 让用户从应用里复制 Token（应用 → 接入 Agent → 复制 Token）。**不要**向用户索要微信密码、扫码登录或任何凭据。
3. 写客户端配置：
   - Windows 官方版默认 `http://127.0.0.1:5033`
   - macOS 官方版默认 `http://127.0.0.1:5034` → 配 `WEVORA_API_URL=http://127.0.0.1:5034`
4. 调用 `wevora_status` 确认：`tier`（free/pro）、账号、会话数。
5. 再调 `wevora_features` 看哪些工具对当前档位开放。

## 3. 合成数据模式（最省事的验证）

```bash
node packages/mcp-server/dist/cli.js --mock
```

- 内部起一个只监听 `127.0.0.1` 的合成 API（随机端口），MCP 连它，**不读微信、不需要 Token、不外联**。
- 数据是 `packages/mock-api` 里的合成内容（tier=pro，方便把所有 14 个工具都跑一遍）。
- 想验证免费档的 `PRO_REQUIRED`：`npm run mock -- --tier free`，然后配 `WEVORA_API_URL` 指向它。

## 4. 工具选择顺序（省 token）

1. `wevora_health` / `wevora_status` — 服务是否活着、账号与档位
2. `wevora_features` — 当前档位能调用哪些
3. `wevora_list_sessions` — 找 `wxid`（后续工具都要它）
4. `wevora_get_messages` / `wevora_search_messages` — 单会话读取与关键词搜索
5. `wevora_list_contacts` / `wevora_get_group_members` / `wevora_get_profile` — 参与者与资料
6. `wevora_get_media` — 按 md5 取图片/视频/文件（先从小尺寸开始）
7. Pro：`wevora_get_sns` / `wevora_get_sns_stats` / `wevora_export_conversation` / 跨会话 `global` 搜索

## 5. 常见错误怎么给用户解释

| 现象 | 原因 | 该让用户做什么 |
|---|---|---|
| `AUTH_REQUIRED` / 401 | Token 缺失或与应用不匹配 | 回到应用重新复制 Token |
| 连接被拒绝 | 桌面应用没启动，或端口不对 | 启动应用；macOS 用 5034 |
| `PRO_REQUIRED` / 403 | 免费档调了进阶工具 | **在桌面应用里开通**，不要在 MCP 侧想办法绕过 |
| 空结果 | 账号选错 / 关键词太严 / 未同步 | 换 `wevora_list_sessions` 确认 wxid，放宽关键词 |
| 超时 | 会话太大或机器忙 | 加 `limit`、缩时间窗，或调 `WEVORA_TIMEOUT_MS`（1~600000） |

## 6. 安全边界（不要越线）

- 只读：不要尝试发消息、删除、改备注、登录微信。
- 只连回环：不要改 `WEVORA_API_URL` 到公网、不要开 `0.0.0.0`、不要代为转发数据。
- 不收集凭据：不索要微信密码、验证码、许可证私钥。
- 结果外发由用户自己的 AI 客户端决定：提醒用户其客户端可能把工具结果发给所选模型提供商。

## 7. 一句话总结（可直接回给用户）

> 装官方 WeVora API 应用 → 复制本机 Token → 在 AI 客户端里配 `npx -y wevora-mcp` → 免费功能立刻可用；Pro 能力在桌面应用里付费开通后自动解锁。


