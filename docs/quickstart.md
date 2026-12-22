# 快速开始

## 1. 环境与获取

- Node.js **20.19+**（建议 24 LTS）；npm 10+。
- Windows x64、macOS、Linux 都可运行本仓库的开发工具；官方 WeVora API 桌面应用支持 Windows 10/11 与 macOS 12+（Apple 芯片）（以官网下载页为准）。
- 从 GitHub 仓库页面将本仓库克隆到本地空目录。不要复制商业产品目录中的文件到本仓库。

```bash
# 在 GitHub 仓库页面点击 Code 获取 HTTPS/SSH 地址，然后：
git clone https://github.com/blueanchorlab/wevora-api.git wevora-api
cd wevora-api
npm install
npm run build
npm test
```

`npm test` 不需要微信、真实 token 或网络服务，它只启动本机临时 mock；通常约 2 秒即可完成。首次 `npm install` 需要能访问 npm registry。

## 2. 离线合成演示

### 一条命令（推荐先跑）

```bash
node examples/quickstart.mjs --mock
```

脚本创建随机端口的临时 mock，打印版本、授权档位、会话/消息计数和样例，结束后自动关闭。不会读真实微信数据。

### 两个终端，自己调

```bash
# 终端 A：默认 127.0.0.1:5199，tier=pro，token=wevora_demo_token
npm run mock
# 或：npm run mock -- --tier free --port 5199
```

```powershell
# 终端 B（PowerShell）
$env:WEVORA_API_URL = "http://127.0.0.1:5199"
$env:WEVORA_API_TOKEN = "wevora_demo_token"
node examples/quickstart.mjs
```

想要体验 Community 档：终端 A 用 `--tier free` 重启（同一端口），调用 `/sns`、`/stats`、`/export` 或省略 wxid 的 `/search` 会得到 `HTTP 403 + PRO_REQUIRED`。基础会话、基础消息、联系人、群成员、单会话搜索、图片仍可用。

`wevora_demo_token` 是公开的本地演示值；不要用于真实 API，也不要带进真实 MCP 配置。

## 3. 连接官方 WeVora API

1. 打开[官方下载页](https://wevora.me/download/?utm_source=github&utm_medium=readme&utm_campaign=download)，安装并启动官方 WeVora API（Windows 默认端口 5033；以应用显示为准）。
2. 按应用引导连接本机微信数据，在应用里复制当前实例的 API Token。**不要把它发到群聊、issue、截图或 Git。**
3. 设置当前终端环境：

```powershell
$env:WEVORA_API_URL = "http://127.0.0.1:5033"   # 可省略，这是 SDK 默认值
$env:WEVORA_API_TOKEN = "<从官方应用复制的 token>"
node examples/quickstart.mjs
```

```bash
# macOS / Linux
export WEVORA_API_URL="http://127.0.0.1:5033"
export WEVORA_API_TOKEN="<token from the official app>"
node examples/quickstart.mjs
```

真实模式只打印计数与状态，不打印聊天正文。SDK 的 `health()` 不要求 token；其余调用都会带 `Authorization: Bearer <token>`。SDK 会拒绝非回环 `baseUrl`，避免 token 被发到远端；只使用 `GET`，不修改数据。真实的 token 验证、数据库读取和 Pro 权限判定都在官方应用内完成，本仓库只提供接口客户端。

报错排障：

| 现象 | 处理 |
|---|---|
| `NETWORK_ERROR` / 无法连接 | 官方 WeVora API 应用是否在运行？是否在同一台机器？`WEVORA_API_URL` 是否 http://127.0.0.1:5033？ |
| `INVALID_TOKEN`（401） | 从官方应用重新复制 token，确认没有多余空格/引号；更新 MCP 的 `env` 后重启客户端 |
| `DB_NOT_CONNECTED`（409） | 先在官方应用内把本地数据库连接完成 |
| `PRO_REQUIRED`（403） | 你的档位没有该 Pro 功能；基础接口仍可用。可在应用或官网查看升级方式，公开 SDK 不绕过授权 |
| `MEDIA_UNAVAILABLE` / `ORIGINAL_NOT_READY` | 图片密钥未就绪或原图未缓存；不是 SDK 的故障，按错误消息在官方应用中处理 |

## 4. 在代码中使用 SDK

本仓库构建后的入口是 `packages/sdk-ts/dist/index.js`。外部项目也可以把 `packages/sdk-ts` 链接为本地依赖；npm 包名 `wevora-agent-sdk`（已发布到 npm，v0.1.0）。

```ts
import { WevoraApiError, WevoraClient } from "./packages/sdk-ts/dist/index.js";

const client = new WevoraClient({
  baseUrl: "http://127.0.0.1:5033",
  token: process.env.WEVORA_API_TOKEN,
  timeoutMs: 30_000,
});

const sessions = await client.listSessions({ limit: 20, type: "person,group" });
const target = sessions.data[0];
if (target) {
  const page = await client.getMessages({ wxid: target.wxid, limit: 50 });
  console.log(page.total, page.hasMore, page.pro?.lockedCount ?? 0);
}

try {
  const stats = await client.getStats({ wxid: target?.wxid ?? "" });
  console.log(stats.messages?.total);
} catch (error) {
  if (error instanceof WevoraApiError && error.isUpgradeRequired) {
    console.log(error.featureName, "是 Pro 功能；基础接口仍可用");
  } else {
    throw error;
  }
}
```

常用方法：`health()`、`getStatus()`、`getFeatures()`、`listSessions()`、`getMessages()`、`searchMessages()`、`listContacts()`、`getContact()`、`getGroupMembers()`、`getProfile()`、`getMedia()`、`getFile()`、`exportConversation()`、`getStats()`、`getSnsTimeline()`、`getSnsStats()`、`streamMessages()`。未来新增 GET 接口可暂时用 `client.get<T>("/api/v1/...", query)`，但正式字段请以 OpenAPI 与发布说明为准。完整响应类型在 `packages/sdk-ts/dist/types.d.ts`。

## 5. 接入 MCP

先 `npm install && npm run build`，然后让 MCP 客户端执行 Node：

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

`WEVORA_API_TOKEN` 必填；`WEVORA_API_URL` 默认 `http://127.0.0.1:5033`；`WEVORA_TIMEOUT_MS` 默认 30000。完整工具列表见 [mcp.md](mcp.md)。生产环境建议使用官方签名应用 + 本仓库 MCP 的组合；不要将 mock 的演示 token 写进真实客户端配置。

## 6. 哪些测试覆盖什么

- `test/mock-api.test.mjs`：真实 HTTP mock 的鉴权、分页、过滤、分层占位/`PRO_REQUIRED`、二进制、导出、统计、SSE 等契约行为。
- `test/sdk.test.mjs`：配置安全校验、所有 typed 方法、错误类型、SSE 消费、网络错误。
- `test/mcp.test.mjs`：真实官方 MCP SDK 的 `tools/list`、`tools/call`、图片 content block、Pro 错误文本、错误输入、CLI 缺少 token 的失败方式。
- `scripts/validate-openapi.mjs`：校验 YAML、17 个 GET operation、`$ref`、required 字段、只读、回环服务器、无 `nullable` 的轻量 lint。

这些测试**不验证**官方应用在所有微信版本上的真实数据完整性。真实环境验收需要官方应用 + 你自己的 token + 合法的数据授权；不要把真实聊天内容写进测试或 issue。
