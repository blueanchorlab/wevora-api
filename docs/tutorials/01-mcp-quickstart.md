# 教程 1：5 分钟让 AI Agent 读到你本机的微信记录（MCP 接入）

> 面向：想让 AI Agent 使用自己微信数据的用户 / 开发者
> 前置：Node.js 20.19+；官方 WeVora API 桌面应用（Windows / macOS Apple 芯片）
> 本教程不需要写代码，改一个 JSON 配置即可。没有微信也能先走第 0 步的 mock 模式试通。

## 0. 先试通，不碰真实数据（可选）

```bash
npx -y wevora-mcp@0.1.1 --mock
```

`--mock` 会在本机起一个只监听 `127.0.0.1` 的合成数据 API，再以 stdio 提供 14 个只读工具。
**不读微信、不需要 Token、不访问外网**，适合先确认客户端接线是否正常。

## 1. 安装官方应用并复制 Token

1. 从官网下载并安装 **WeVora API** 桌面应用（Windows 或 macOS）。
2. 在应用里连接本机微信数据目录。
3. 打开「接入 Agent」→ **复制 Token**（每个安装实例独立，等同本机密码，不要外传）。

## 2. 配置你的 MCP 客户端

任何支持 stdio 的 MCP 客户端都可以（Cursor、ZCode、DeepSeek Harness、自研 Agent 等）。
在它的 MCP 配置里加入：

```json
{
  "mcpServers": {
    "wevora": {
      "command": "npx",
      "args": ["-y", "wevora-mcp@0.1.1"],
      "env": {
        "WEVORA_API_TOKEN": "<从官方应用复制的 Token>"
      }
    }
  }
}
```

macOS 官方版的本地端口是 **5034**（Windows 是 5033），请再补一项：

```json
"env": {
  "WEVORA_API_TOKEN": "<token>",
  "WEVORA_API_URL": "http://127.0.0.1:5034"
}
```

可选：`"WEVORA_TIMEOUT_MS": "30000"`（1 到 600000 之间，默认 30000）。

## 3. 让 Agent 做第一件事

重启客户端后，直接对 Agent 说：

```
先调用 wevora_health 确认服务在跑，再调 wevora_features 告诉我当前档位能做什么
```

正常时你会看到 `status: ok`、版本号，以及已解锁的功能清单。

接着让它找会话：

```
用 wevora_list_sessions 列出最近的 10 个会话，只要名字和时间，不要正文
```

拿到 `wxid` 后，才让它读内容：

```
用 wevora_get_messages 读 wxid_xxx 最近 20 条，只要文字，先不要解析卡片
```

## 4. 14 个只读工具能做什么

| 工具 | 用途 |
|---|---|
`wevora_health` | 探活（不需要 Token） |
`wevora_status` | 档位、数据库状态、登录账号摘要 |
`wevora_features` | 当前档位可用功能 |
`wevora_list_sessions` | 列会话，找 `wxid` |
`wevora_get_messages` | 读单个会话的消息 |
`wevora_search_messages` | 单会话关键词搜索（免费） |
`wevora_list_contacts` / `wevora_get_group_members` / `wevora_get_profile` | 联系人、群成员、账号资料 |
`wevora_get_media` | 按 md5 取图片/视频/文件 |
`wevora_export_conversation` | 结构化导出（Pro） |
`wevora_get_stats` | 会话统计（Pro） |
`wevora_get_sns` / `wevora_get_sns_stats` | 朋友圈时间线与统计（Pro） |

**全部只读**：不能发消息、不能登录、不能改数据；连接器只访问 `127.0.0.1`，不会把消息上传到 WeVora 服务器。

## 5. 免费档 vs Pro

- 免费档（Community）：文字/图片/视频/文件/语音等基础消息、会话、联系人、群成员、资料、按 md5 取媒体、单会话关键词搜索。
- Pro：朋友圈、合并转发/笔记/引用完整内容、链接卡片/小程序/视频号、跨会话搜索、结构化导出、批量统计。

没有 Pro 时，基础接口照常工作，进阶接口返回 HTTP 403 + `PRO_REQUIRED`。
**升级入口只在官方桌面应用里**：应用内订阅 → 支付 → 应用刷新授权 → 同一进程里的 MCP 工具随即解锁，不需要改配置。

## 6. 常见问题

| 现象 | 原因 | 处理 |
|---|---|---|
`AUTH_REQUIRED` / 401 | Token 缺失或与应用不匹配 | 回应用重新复制 Token |
连接被拒绝 | 应用没启动，或端口不对 | 启动应用；macOS 记得配 5034 |
`PRO_REQUIRED` / 403 | 免费档调了 Pro 工具 | 在应用里开通，不要在客户端侧绕过 |
返回空 | 会话选错 / 关键词太严 | 先 `wevora_list_sessions` 确认 `wxid` |
超时 | 会话太大 | 加 `limit`、缩小时间窗，或调大 `WEVORA_TIMEOUT_MS` |

## 7. 隐私边界

- Token 只放在你本机客户端的配置里，不进 Git、不发群。
- 连接器本身不上传数据；但**你的 AI 客户端可能按它自己的隐私设置把工具结果发给所选模型提供商**——请只使用你信任的客户端。
- 官方应用、闭源引擎与 Pro 能力适用其商业条款；本仓库（SDK/MCP/契约/mock）是 Apache-2.0。
