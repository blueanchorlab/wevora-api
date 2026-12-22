<div align="center">

<img src="assets/wevora-api-icon.webp" width="112" height="112" alt="WeVora API 图标">

# WeVora Agent Kit

**把经你授权的本地数据，安全地提供给 AI Agent。**

[官网](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=open_source) · [官方下载](https://wevora.me/download/?utm_source=github&utm_medium=readme&utm_campaign=download) · [Pro 方案](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=pro#tier-title) · [快速开始](#快速开始)

`Apache-2.0` · `OpenAPI 3.1` · `TypeScript SDK` · `MCP` · `local-first` · [MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=wevora)

<sub>English: [README.en.md](README.en.md) · Agent 说明：[AGENTS.md](AGENTS.md) · 机器可读摘要：[llms.txt](llms.txt)</sub>

</div>

---

WeVora Agent Kit 是 [WeVora API](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=open_source) 的**开放集成层**。它用一份明确的接口契约、一个零运行时依赖的 TypeScript SDK、一个本机 MCP stdio 连接器和一个使用合成数据的 mock server，让 AI 工具与脚本通过 `http://127.0.0.1:5033/api/v1` 读取你已授权访问的本地数据。

本仓库提供开放集成层及其示例、测试和文档；官方 WeVora API 应用与 Pro 服务由 WeVora 官方维护。**本仓库不是 WeVora API 引擎源码仓库。**

## 30 秒跑起来（不需要微信或任何真实数据）

环境：Node.js 20.19+（推荐 24 LTS）与 npm。Windows、macOS、Linux 均可运行本仓库的开发工具。

```bash
git clone https://github.com/blueanchorlab/wevora-api.git wevora-api
cd wevora-api
npm install
npm run build
node examples/quickstart.mjs --mock
```

`--mock` 会临时启动一个只监听 `127.0.0.1` 的合成 API（随机端口），跑完自动关闭。它不读取微信数据、不需要 token、不访问外网。也可以分两个终端运行：

```bash
# 终端 A：启动 mock API，默认 http://127.0.0.1:5199，合成数据，tier=pro
npm run mock

# 终端 B（PowerShell）：连上这个 mock
$env:WEVORA_API_URL = "http://127.0.0.1:5199"
$env:WEVORA_API_TOKEN = "wevora_demo_token"
node examples/quickstart.mjs
```

想体验免费档返回 `PRO_REQUIRED` 的效果？终端 A 改成 `npm run mock -- --tier free`。

`wevora_demo_token` 只是本地 mock 的公开演示 token，**绝不要用于真实 WeVora API 或提交进配置仓库**。完整步骤见 [docs/quickstart.md](docs/quickstart.md)。

## 接入官方 WeVora API

1. 从[官网下载页](https://wevora.me/download/?utm_source=github&utm_medium=readme&utm_campaign=download)安装官方 WeVora API，按应用引导连接本机数据。
2. 在官方应用里复制本机的 API Token（每个安装实例独立）。
3. 把 Token 放进**你本机的环境变量或 MCP 客户端配置**，不要提交到 Git。

```powershell
# PowerShell 当前会话；真实连接默认用官方应用 http://127.0.0.1:5033（可省略 WEVORA_API_URL）
$env:WEVORA_API_TOKEN = "<从官方应用复制的 token>"
node examples/quickstart.mjs
```

```ts
import { WevoraApiError, WevoraClient } from "wevora-agent-sdk";

const client = new WevoraClient({
  // baseUrl 默认 http://127.0.0.1:5033；只接受回环地址
  token: process.env.WEVORA_API_TOKEN,
});

const sessions = await client.listSessions({ limit: 20, type: "person,group" });
console.log(`找到 ${sessions.total} 个会话`);

try {
  const moments = await client.getSnsTimeline({ limit: 10 });
  console.log(moments.data.length);
} catch (error) {
  if (error instanceof WevoraApiError && error.isUpgradeRequired) {
    console.log("这是 Pro 功能；基础消息读取不受影响。", error.featureName);
  } else {
    throw error;
  }
}
```

SDK 与 MCP 已发布到 npm：`wevora-agent-sdk@0.1.0`、`wevora-mcp@0.1.0`、`wevora-mock-api@0.1.0`，可直接 `npm install` / `npx` 使用；也可从本仓库源码构建（`packages/sdk-ts/dist`）。

## 用 MCP 接入 AI 客户端

官方 API 应用启动后，可按如下方式配置 MCP 客户端（Cursor、ZCode、DeepSeek Harness 等任意支持 stdio MCP 的 AI Agent 客户端）：

```jsonc
{
  "mcpServers": {
    "wevora": {
      "command": "node",
      "args": ["<ABSOLUTE_PATH_TO_REPO>/packages/mcp-server/dist/cli.js"],
      "env": {
        "WEVORA_API_TOKEN": "<your local WeVora API token>"
        // 可选：WEVORA_API_URL 默认 http://127.0.0.1:5033；WEVORA_TIMEOUT_MS 默认 30000
      }
    }
  }
}
```

### 一行安装（npm，推荐）

```jsonc
{
  "mcpServers": {
    "wevora": {
      "command": "npx",
      "args": ["-y", "wevora-mcp@0.1.0"],
      "env": {
        "WEVORA_API_TOKEN": "<from the official app>"
        // macOS 官方版默认 5034：另加 "WEVORA_API_URL": "http://127.0.0.1:5034"
      }
    }
  }
}
```

**不用微信、不用 Token 先试通接线**（合成数据，只监听 127.0.0.1）：

```jsonc
{ "mcpServers": { "wevora": { "command": "npx", "args": ["-y", "wevora-mcp@0.1.0", "--mock"] } } }
```

从源码运行（开发/离线）：先 `npm install && npm run build`，再把上面的 `command`/`args` 换成
`"command": "node"`、`"args": ["<ABSOLUTE_PATH_TO_REPO>/packages/mcp-server/dist/cli.js"]`。
[examples/mcp-config.example.json](examples/mcp-config.example.json) 是同一份模板。

**14 个只读 MCP 工具**：`wevora_health`、`wevora_status`、`wevora_features`、`wevora_list_sessions`、`wevora_get_messages`、`wevora_search_messages`、`wevora_list_contacts`、`wevora_get_group_members`、`wevora_get_profile`、`wevora_get_media`、`wevora_export_conversation`、`wevora_get_stats`、`wevora_get_sns`、`wevora_get_sns_stats`。详细参数与权限说明见 [docs/mcp.md](docs/mcp.md)。

MCP 连接器在请求成功后，把返回内容交给你的 AI 客户端。**连接器不读取数据库、不上传数据到 WeVora 的服务器；但你的 AI 客户端可能按它自己的隐私设置把工具结果发给所选模型提供商。** 请只使用你信任的客户端，并在发送敏感内容前了解其数据处理方式。

## 免费 vs Pro（当前官网口径）

| 能力 | Community | Pro |
|---|---:|---:|
| 基础消息：文字 / 图片 / 视频 / 文件 / 语音 / 表情等 | ✓ | ✓ |
| 会话、联系人、群成员、账号资料 | ✓ | ✓ |
| 图片按 md5 获取、单会话关键词搜索、基础 SSE 实时推送 | ✓ | ✓ |
| 朋友圈时间线与发帖统计 | — | ✓ |
| 合并转发 / 笔记 / 引用完整内容 | — | ✓ |
| 链接卡片、小程序、视频号 | — | ✓ |
| 跨会话搜索、结构化导出、批量与统计 | — | ✓ |

> 以 [官网定价区](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=pricing#tier-title) 与运行中的 `GET /api/v1/features` 为准。未上线功能不写入本表。免费档不是限时试用：没有 Pro 订阅时基础接口正常返回，进阶接口返回 HTTP 403 + `PRO_REQUIRED`，不会因为没订阅就让基础能力报错。

Pro 能力由官方服务提供；本仓库不包含其实现。SDK/MCP 只负责把服务端的结构化响应或 `PRO_REQUIRED` 提示清楚地带给调用方。

## 范围说明

本仓库只包含开放集成层及其示例、测试和文档；官方 WeVora API 应用及商业服务不在本仓库中。安全报告与品牌使用边界见 [SECURITY.md](SECURITY.md) 与 [TRADEMARK.md](TRADEMARK.md)。

## 开发者命令

```bash
npm install                 # 安装工作区开发依赖
npm run build               # tsc 构建 SDK 与 MCP 到各自 dist/
npm run validate:openapi    # 解析并自检 spec/openapi.yaml
npm run test                # build + OpenAPI lint + mock/SDK/MCP 全套测试
npm run mock                # 合成 data API，默认 127.0.0.1:5199
npm run test:live-mock      # 自包含的 quickstart 演示
```

`npm run mock -- --help` 可查看参数：`--port`、`--tier pro|free`、`--token`。mock 只绑定 `127.0.0.1`，拒绝通过 query string 传递 token，全部测试数据为合成内容。

## 文档索引

- [快速开始](docs/quickstart.md)
- [架构与范围说明](docs/architecture.md)
- [API 契约与错误模型](docs/api.md)
- [MCP 接入与工具](docs/mcp.md)
- [给 AI Agent 的接入说明](docs/for-ai-agents.md)（Agent 执行用，含错误处理与人话解释）
- 教程：[01 MCP 5 分钟接入](docs/tutorials/01-mcp-quickstart.md) · [02 TypeScript SDK 脚本](docs/tutorials/02-sdk-scripting.md) · [03 mock 与 CI](docs/tutorials/03-mock-and-ci.md)
- [发布前清单](docs/launch-checklist.md)（维护者）
- Agent 仓库约定：[AGENTS.md](AGENTS.md) · 机器可读摘要：[llms.txt](llms.txt) · English：[README.en.md](README.en.md)
- [变更记录](CHANGELOG.md) · [贡献指南](CONTRIBUTING.md) · [安全政策](SECURITY.md) · [行为准则](CODE_OF_CONDUCT.md) · [商标政策](TRADEMARK.md)

## 许可证

本仓库的代码、OpenAPI 契约、文档和 mock 采用 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)（副本见 [LICENSE](LICENSE)）。官方 WeVora 应用的安装包、闭源引擎与 Pro 功能适用其自身商业条款，不因本仓库的 Apache-2.0 许可而变为开源或免费。WeVora 名称、标识与官方产品不随 Apache-2.0 许可一并授权，详见 [TRADEMARK.md](TRADEMARK.md)。

## 官方链接（带 UTM，便于官网统计来自 GitHub 的导流）

- 官网：<https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=open_source>
- 官方下载：<https://wevora.me/download/?utm_source=github&utm_medium=readme&utm_campaign=download>
- Pro 方案：<https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=pro#tier-title>
