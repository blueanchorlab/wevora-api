# MCP 接入

`wevora-mcp` 是一个 stdio MCP server：从环境变量读取本机 API 地址与 token，把只读 HTTP 调用包装成 MCP tools。它不内嵌数据库引擎或 key 提取代码，也不对 stdout 打印调试信息。

## 启动

```bash
npm install
npm run build
# 在 MCP 客户端配置中把 command 指向 node，args 指向本仓库绝对路径下的 dist/cli.js
```

已从 npm 安装（`npx -y wevora-mcp@0.1.0`）时不需要上面的构建步骤，直接写客户端配置即可。

```jsonc
{
  "mcpServers": {
    "wevora": {
      "command": "node",
      "args": ["<ABSOLUTE_PATH_TO_REPO>/packages/mcp-server/dist/cli.js"],
      "env": {
        "WEVORA_API_TOKEN": "<your local WeVora API token>"
      }
    }
  }
}
```

### 零配置试用：`--mock`

```bash
node packages/mcp-server/dist/cli.js --mock
# 或（npm 发布后）：npx -y wevora-mcp@0.1.0 --mock
```

`--mock` 会在进程内启动 `wevora-mock-api`（只监听 `127.0.0.1` 的随机端口），再照常以 stdio 提供 14 个工具：

- **不读取微信、不需要 Token、不访问外网**，合成数据固定 `tier=pro`；
- 用来验证客户端接线、给目录做"可试用"、跑 CI；
- 想验证免费档的 `PRO_REQUIRED`，单独起 `npm run mock -- --tier free` 并把 `WEVORA_API_URL` 指过去。

环境变量：

| 变量 | 必填 | 默认值 | 说明 |
|---|---:|---|---|
| `WEVORA_API_TOKEN` | 是 | — | 官方 WeVora API 应用里的本机 token；缺少时 stderr 给出明确错误并以退出码 1 退出 |
| `WEVORA_API_URL` | 否 | `http://127.0.0.1:5033` | 必须是回环 HTTP(S) URL，尾随 `/api/v1` 会自动规范化；拒绝远端主机 |
| `WEVORA_TIMEOUT_MS` | 否 | `30000` | 单次 HTTP 超时毫秒，1..600000 |

`packages/mcp-server/README.md` 中的 `npx wevora-mcp` 形式适用于 npm 包正式发布后；在此之前或离线环境，请按上面的 `node` + 本仓库路径方式启动。npm 发布状态以仓库 Release 为准。

## 工具清单（14 个，全部只读）

| 工具 | 对应接口 | 档位 | 用途 |
|---|---|---|---|
| `wevora_health` | `GET /health` | 免费 | 探活（不需要 token，但 CLI 仍需 `WEVORA_API_TOKEN` 供其他工具用） |
| `wevora_status` | `GET /api/v1/health` | 免费 | 授权档位、可用/锁定功能、账号与数据库状态 |
| `wevora_features` | `GET /api/v1/features` | 免费 | 功能 `unlocked` 清单 |
| `wevora_list_sessions` | `GET /api/v1/sessions` | 免费 | 发现会话 `wxid`；`limit/offset/keyword/type` |
| `wevora_get_messages` | `GET /api/v1/messages` | 免费基础 / Pro 内容 | 按 `wxid` 读消息；Pro 内容在免费档为占位 |
| `wevora_search_messages` | `GET /api/v1/search` | 带 wxid 免费 / 不带 Pro | `keyword` 必填；省略 wxid 会触发 `PRO_REQUIRED` |
| `wevora_list_contacts` | `GET /api/v1/contacts` | 免费 | 联系人列表、模糊过滤 |
| `wevora_get_group_members` | `GET /api/v1/group-members` | 免费 | 群成员 |
| `wevora_get_profile` | `GET /api/v1/profile` | 免费 | 当前账号资料与微信兼容信息；`avatar:false` 可省去大头像 |
| `wevora_get_media` | `GET /api/v1/media/{md5}` | 免费 | 返回 MCP `image` content block；原图未就绪时保留服务端错误，不拿 thumbnail 冒充原图 |
| `wevora_export_conversation` | `GET /api/v1/export` | Pro | JSON 或 Markdown 导出 |
| `wevora_get_stats` | `GET /api/v1/stats` | Pro | 消息统计；注意 `sampling` |
| `wevora_get_sns` | `GET /api/v1/sns` | Pro | 朋友圈时间线 |
| `wevora_get_sns_stats` | `GET /api/v1/sns/stats` | Pro | 朋友圈统计 |

SSE（`/api/v1/push/messages`）是长连接流式 API，不在同步 MCP tool 中提供；请用 SDK 的 `streamMessages()`（详见 [api.md](api.md)）。附件下载 `GET /api/v1/media/{talker}/files/{fileName}` 由 SDK 的 `getFile()` 提供，不打包成模型图片块。

## 返回与错误语义

- 成功的对象/数组结果以格式化 JSON 字符串放在 `text` content block，模型可直接解析；`get_media` 返回 `image` content block（base64 + mimeType）+ 简短 text。所有工具带 `readOnlyHint: true`、`destructiveHint: false`、`idempotentHint: true`、`openWorldHint: false`。
- 缺少必填参数、参数类型错误或未知工具时，返回 `isError: true` 的说明，不抛栈、不退出进程。
- 未订阅调用 Pro 工具 → `isError: true`，文本包含 `PRO_REQUIRED`、功能名称、基础功能仍可用的提示以及带 UTM 的官网升级说明：
  `https://wevora.me/wevora-api/?utm_source=mcp&utm_medium=tool_error&utm_campaign=pro#tier-title`
- Token 无效 → 提示重新复制并更新 `WEVORA_API_TOKEN`；文本不回显 token。
- 无法连接 / 超时 → 检查官方应用是否启动、数据库是否连接。
- 这些错误文本可能被你的 AI 客户端/模型看到；不要将真实 token、聊天原文或客户资料放进 issue。

## 安全提醒

1. MCP 客户端可以读取你允许它调用工具的结果；返回的聊天内容可能被其发给你选择的模型提供商。仅在你信任的客户端与模型环境中使用。
2. 不要在多人共享机器/账号上把真实 token 写进全局配置；使用客户端的环境变量或密钥库。
3. 测试/演示一律用 `npm run mock` 的 `wevora_demo_token` 与合成数据；真实 token 不提交到 Git、不发图、不进日志。
4. 工具接口没有写操作；若你要拓展写入功能，应先单独设计权限、确认流程与审计机制，不属于本仓库 v0.1 范围。
