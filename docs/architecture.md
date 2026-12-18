# 架构与开源边界

## 一张图

```text
AI 客户端 / Agent（WorkBuddy、ZCode、DeepSeek Harness、自定义脚本）
                    │
        WeVora Agent Kit（本仓库，Apache-2.0）
        OpenAPI 3.1 · TypeScript SDK · MCP stdio · mock · examples
                    │  GET http://127.0.0.1:5033/api/v1
                    │  Authorization: Bearer <per-install token>
                    ▼
        WeVora API 官方桌面应用（闭源商业软件）
        ├─ Community：基础消息、会话、联系人、群成员、资料、图片、单会话搜索、基础 SSE
        ├─ Pro（订阅）：朋友圈、结构化内容、跨会话搜索、导出、统计
        └─ 本地只读引擎、许可证、支付；不向 WeVora 云端上传聊天内容
```

## 本仓库的职责

| 层 | 位置 | 职责 |
|---|---|---|
| HTTP 契约 | `spec/openapi.yaml` | 定义对外路径、参数、响应和错误模型；运行时实际能力以 `/api/v1/features` 为准 |
| SDK | `packages/sdk-ts` | 类型化调用、Bearer 头、回环限制、超时与取消、错误类型、SSE 解析；零运行时 npm 依赖 |
| MCP | `packages/mcp-server` | 把 API 暴露为 14 个只读工具；stdout 只走 MCP 协议，错误以工具结果文本说明 |
| Mock | `packages/mock-api` | 无微信依赖的合成 API；用来做离线开发与契约回归，不是官方数据引擎 |
| 文档/示例 | `README.md`、`docs`、`examples` | 明确开源与付费边界；官网导流标识（UTM） |

## 明确不在这里

- 微信数据库读取、密钥提取/扫描、解密算法、WCDB FFI 绑定或任何原生 DLL（`wx_key.dll`、`wcdb_api.dll`、`WCDB.dll` 等）。
- 官方 WeFlow/WeVora 衍生源码、打包产物、备份文件或客户数据。
- Pro 搜索、结构化内容解析、统计/导出实现；这些只存在于官方闭源进程内。
- 许可证签名私钥、支付后台配置、管理员 token、真实客户 token 或日志。

本仓库是**独立编写**的集成层。它不声称得到 WeFlow 作者、腾讯或微信的背书。官方 WeVora API 自身的上游授权/商业许可问题由官方产品方另行处理，与本公开 SDK 代码无关；不要把官方安装包或其中的二进制复制到本仓库。

## 数据流与信任边界

1. 用户在本机运行官方应用，完成微信数据库连接和授权；数据由官方应用读取。
2. SDK/MCP 只通过 `127.0.0.1` 的 HTTP API 请求数据。SDK 强制 `baseUrl` 为回环主机（`127.0.0.0/8`、`localhost`、`::1`），并设置 `redirect: "error"`，避免 bearer token 被 30x 转发到远端。
3. 本仓库的 mock server 只监听 `127.0.0.1`，不保存状态，不需要外网；所有数据在源码中标注为合成数据。
4. MCP 把结果交给你配置的客户端；**客户端/模型提供商可能按其自身设置处理或传输这些内容**。本连接器不增加任何遥测或云调用；“数据不离开本机”只在官方应用和连接器本身范围内成立，不能替代 AI 客户端侧的数据处理评估。
5. 任何获得本机 token 且能访问回环 API 的本机进程都可以调用它。请保护本机账号与 token，不要把 API 暴露到非回环接口。默认只支持只读 GET；开放写操作不属于 v1。

## 供应与兼容策略

- 契约版本 `0.1.0` 对应 WeVora API 约 Windows 1.0.35 / macOS 1.1.8 的公开接口口径。官方应用可能按平台和版本返回不同字段；SDK 类型保留可扩展字段，真实运行时由 `/api/v1/features` 告知可用性。
- OpenAPI 是接口意图，mock 是合成的行为样本。某个新端点必须同时更新：`spec/openapi.yaml`、mock、SDK 方法/类型、MCP 工具（如适用）、测试和文档；不能只改 README 承诺。
- 删除或改名字段需有弃用说明和版本策略。不要基于未发布的 Pro 端点（例如当前没有的“收藏”API）写宣传或工具。
- 商业边界：公开仓保持有意义地可用；Pro 高价值实现不提交到这里，也不把授权判断做在公开 SDK 里。官方构建、兼容更新、结构化内容和售后是付费点，隐私与只读是信任基础。

## 为什么不直接开放 WeVora API 引擎

官方产品的第三方声明自述其为 WeFlow 衍生作品，上游许可为 CC BY-NC-SA 4.0，并严禁二次售卖；在取得书面商业授权/再许可或完成 clean-room 重写前，整仓公开或换成 MIT/Apache 有显著授权风险。此外，实际引擎还含签名私钥、支付和原生闭源组件。**开放 SDK/契约/MCP 不是绕过许可，而是从零写的、真正开源的集成层**；官方产品与上游授权另行处理。
