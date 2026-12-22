# API 契约与错误模型

完整机器可读定义在 [`spec/openapi.yaml`](../spec/openapi.yaml)（OpenAPI 3.1，17 个只读 GET operation）。本文只说明使用约定和容易踩坑的地方。

## 基础约定

- 基址：`http://127.0.0.1:5033`（官方应用默认）。实际端口以应用设置为准。
- 鉴权：除 `GET /health` 外，所有 `/api/v1/*` 都需要 `Authorization: Bearer <token>`。Token 是每个安装实例的本机凭证，不是云端账号密码。
- 新集成不要使用 query string token（旧官方应用可能兼容 `?access_token=`）。本仓库 SDK/MCP 只发送 header；mock 故意拒绝 query token，防止坏示例传播。
- 响应通常 `{ "success": true, ... }`；错误统一为 `{ "success": false, "error": "...", "code": "..." }`。`PRO_REQUIRED` 另外带 `feature`（部分端点）、`featureName`、`upgrade: true` 和 HTTP 403。
- SDK 的 `WevoraApiError` 暴露 `status`、`code`、`apiMessage`、`feature`、`featureName`、`isUpgradeRequired`；`WevoraNetworkError` 表示连接/超时/不可解析，不是服务端业务拒绝。
- 本契约只含 GET；官方应用只读取本地数据，不提供写入/删除/发送端点。

## 端点速览

| 方法 & 路径 | 档位 | 说明 |
|---|---|---|
| `GET /health` | 公开 | 服务存活、版本、uptime、数据库连接布尔值；不需要 token |
| `GET /api/v1/health` | 免费 | 鉴权后的授权档位、功能列表、数据库/账号摘要 |
| `GET /api/v1/features` | 免费 | 运行时功能清单；Pro 项的 `unlocked` 为实际权益 |
| `GET /api/v1/sessions` | 免费 | 会话分页 `limit/offset/keyword/type` |
| `GET /api/v1/messages` | 免费基础 / Pro 内容 | 会话消息；Community 对 Pro 内容返回带 `pro:true` 的占位；`parsed` 仅 Pro |
| `GET /api/v1/search` | 带 `wxid` 免费；不带为 Pro | 单会话搜索 / 跨会话搜索（`pro.searchGlobal`） |
| `GET /api/v1/contacts`、`/contacts/{wxid}` | 免费 | 联系人列表与单个联系人 |
| `GET /api/v1/group-members?wxid=...` | 免费 | 群成员、群昵称、群主标记 |
| `GET /api/v1/profile` | 免费 | 当前账号资料、头像 data URL（`avatar=0` 可省）、微信版本兼容信息 |
| `GET /api/v1/media/{md5}` | 免费 | 本机缓存图片字节；可 `variant=auto|original|thumb`；不保证原图已在本地 |
| `GET /api/v1/media/{talker}/files/{fileName}` | 免费 | 本机已下载的群文件/附件；`download=1` 加附件头 |
| `GET /api/v1/sns`、`/sns/stats` | Pro `pro.sns` | 朋友圈时间线与统计 |
| `GET /api/v1/export` | Pro `pro.export` | JSON 或 Markdown 导出（`format=json|md`，≤5000 条） |
| `GET /api/v1/stats` | Pro `pro.batch` | 单会话精确或账号级抽样统计；看 `sampling` 字段 |
| `GET /api/v1/push/messages` | 免费基础 | SSE 长连接；`event: messages`、可能 `media.ready`；免费档推送基础消息并脱敏 Pro 内容 |

官网宣传口径里“15 个接口”按产品分组计数；本契约把 `/contacts/{wxid}` 与媒体图片/附件两个路径拆开，所以 OpenAPI 中有 17 个 path item。以本表和 OpenAPI 的操作为准。

## 分页与时间

- `/messages`：`limit` 必须在 1..1000（越界返回 400，不静默钳制）；`offset ≥ 0`。默认按 `createTime` 倒序；`total` 与 `hasMore` 告诉是否还有下一页。
- 时间参数使用 Unix 秒；`/messages` 的 `start/end` 也接受 `YYYYMMDD`（按 UTC 00:00 解释）。若用同一个日期作为上下界，想覆盖当天全部消息请把 `end` 设为次日（YYYYMMDD）或对应的 Unix 秒。`since/until` 是搜索/朋友圈的过滤命名。
- `afterSeq`：只返回 `createTime > afterSeq`；响应 `nextSeq` 取本页最大 `createTime`，适合增量同步。没有新消息时 `nextSeq` 可能为 `null`。
- `/sessions` 分页上限 500/页；`/contacts` 上限 500/页；`/search` 上限 500，跨会话另有 `perSession`、`maxSessions`、`dllBudget`；`/sns` 上限 200/页。不要硬编码页数，按 `total/hasMore/truncated` 判断覆盖度。

## Community 的“占位而不是消失”

免费档调用 `/messages` 时，基础消息原样返回；Pro 类型（如合并转发、笔记、引用、链接卡片等）的内容被替换为：

```json
{
  "localId": 104,
  "createTime": 1797587900,
  "type": 49,
  "sender": "wxid_demo_alice",
  "isSend": false,
  "content": "[需要开通订阅] 合并转发的聊天记录",
  "pro": true,
  "requiredFeature": "pro.forward",
  "featureName": "合并转发的聊天记录"
}
```

这样 Agent 不会把“这里有内容但没开通”误判为“这段时间没有消息”。响应顶层还可能有 `pro.lockedCount` / `pro.lockedKinds` / `pro.upgrade`。不要把 `pro:true` 的占位当作原文或拿去做内容分析。

## 错误处理示例

```ts
import { WevoraApiError, WevoraNetworkError } from "wevora-agent-sdk";

try {
  await client.getSnsTimeline();
} catch (error) {
  if (error instanceof WevoraApiError) {
    if (error.isUpgradeRequired) {
      // 403 PRO_REQUIRED：功能可用但要订阅，不应据此判断 API 故障
      console.log(error.featureName);
    } else if (error.code === "INVALID_TOKEN") {
      // 从官方应用重新复制 token
    } else if (error.code === "DB_NOT_CONNECTED") {
      // 在官方应用中完成数据库连接
    }
  } else if (error instanceof WevoraNetworkError) {
    // 服务没起、超时或返回了非 JSON；检查 WEVORA_API_URL
  }
}
```

已定义并使用的错误码包括 `INVALID_TOKEN`、`BAD_REQUEST`、`PRO_REQUIRED`、`NOT_FOUND`、`DB_NOT_CONNECTED`、`KEY_INVALID`、`NOT_SUPPORTED`、`MEDIA_UNAVAILABLE`、`ORIGINAL_NOT_READY`、`PROFILE_FAILED`、`INTERNAL`。未知新错误码应走通用 `WevoraApiError`，不要崩溃。

## 响应示例 ≠ 真实客户数据

`packages/mock-api/src/data.mjs` 的所有账号、wxid、消息、朋友圈、附件名和图片均为合成。真实 `/messages` 的 `content` 可能是 XML，`parsed.kind` 的值/字段会随微信版本演化；以官方应用的运行响应和更新说明为准。任何类型声明中的扩展字段都可能出现。

## 兼容与版本

- 契约版本 `0.1.0`，Node SDK 0.1.0。API 路径带 `/api/v1/`；破坏性变更应开新主版本并给弃用窗口。
- 官方应用的真实行为受平台（Windows/macOS）与微信版本影响。SDK/MCP 的 CI 只对合成 mock 做契约回归；与官方应用的真实联调需用户本人安装并授权。
- 接口范围以官网当前能力表和 `/api/v1/features` 为准。契约、SDK、MCP 和 mock 均不承诺“收藏 API”（`pro.favorites`）。
