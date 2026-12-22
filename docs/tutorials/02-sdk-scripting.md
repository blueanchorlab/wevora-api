# 教程 2：用 TypeScript SDK 写自己的只读导出脚本

> 面向：要在脚本/服务里读取本机微信数据的开发者
> 前置：Node.js 20.19+、官方 WeVora API 应用已启动、已复制本机 Token

SDK 是 `wevora-agent-sdk`：零运行时依赖、只发 GET、强制回环地址、带类型与结构化错误。
它只负责调用**本机** `http://127.0.0.1:5033`（macOS 5034），不包含引擎，也不上传数据。

## 1. 安装

```bash
npm i wevora-agent-sdk@0.1.0
```

## 2. 最小可用脚本

```ts
import { WevoraClient, WevoraApiError } from "wevora-agent-sdk";

const client = new WevoraClient({
  baseUrl: process.env.WEVORA_API_URL ?? "http://127.0.0.1:5033",
  token: process.env.WEVORA_API_TOKEN, // 从官方应用复制
});

const health = await client.health();          // 不需要 token
console.log("health:", health.status, health.version);

const status = await client.getStatus();       // 档位、账号摘要
console.log("tier:", status.plan.tier);

const sessions = await client.listSessions({ limit: 10, type: "person" });
for (const s of sessions.data) console.log(s.wxid, s.name ?? s.remark ?? "");
```

## 3. 读消息、搜索、导出

```ts
const msgs = await client.getMessages({ wxid: "wxid_xxx", limit: 50 });
for (const m of msgs.data) {
  console.log(new Date(m.createTime * 1000).toISOString(), m.type, m.content ?? "");
}

// 单会话关键词搜索（免费）
const found = await client.searchMessages({ wxid: "wxid_xxx", keyword: "合同", limit: 20 });
console.log("命中:", found.count);

// 结构化导出（Pro）；免费档会抛 PRO_REQUIRED
try {
  const md = await client.exportConversation({ wxid: "wxid_xxx", format: "md" });
  console.log(md.content.slice(0, 200));
} catch (error) {
  if (error instanceof WevoraApiError && error.code === "PRO_REQUIRED") {
    console.log("需要 Pro：请在官方桌面应用里升级后重试");
  } else throw error;
}
```

## 4. 图片与文件：按 md5 取二进制

```ts
const media = await client.getMedia("0f1e2d...md5", { kind: "image" });
await writeFile("out.jpg", media.buffer);     // 只拿到本机已缓存的原图；不会用缩略图冒充
```

先从小文件开始；大视频会占用较多内存与时间，必要时用 `WEVORA_TIMEOUT_MS` 或分批读取。

## 5. 实时消息：SSE

```ts
const controller = new AbortController();
for await (const event of client.streamMessages({ signal: controller.signal })) {
  console.log(event.type, event.md5 ?? event.wxid ?? "");
  if (event.type === "media.ready") { /* 此时图片已落盘，可按 md5 取 */ }
  // 需要时 controller.abort();
}
```

## 6. 错误处理

| 错误码 | 含义 | 处理建议 |
|---|---|---|
`AUTH_REQUIRED` / 401 | Token 缺失或不匹配 | 回应用重新复制 |
`PRO_REQUIRED` / 403 | 免费档调 Pro 接口 | 在官方应用内升级，客户端不绕过 |
`INVALID_RESPONSE` | 本机返回非 JSON | 检查应用版本与本仓库契约版本 |
网络类错误 | 应用未启动 / 端口不对 | macOS 用 5034；确认应用在跑 |

所有错误都是 `WevoraApiError` / `WevoraConfigError` / `WevoraNetworkError`，带 `code` 与可读消息。

## 7. 安全与不变量

- `baseUrl` 必须是回环地址（`127.0.0.0/8`、`localhost`、`::1`），传公网地址会直接抛配置错误，避免 Token 被发到远端。
- 只发 `GET`；不会写你的微信数据。
- Token 只从环境变量或构造参数读取，别写进代码仓库。
- 开发/CI 不想依赖真实数据时，用 `wevora-mock-api` 起一个合成 API（见教程 3）。
