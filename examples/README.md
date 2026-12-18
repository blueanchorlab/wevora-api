# Examples

所有示例都只读、只连回环地址。默认示例使用合成数据，不读取真实微信库。

- `quickstart.mjs`：自包含演示 `node examples/quickstart.mjs --mock`（或 `npm run test:live-mock`）。连接真实官方 API 时设置 `WEVORA_API_TOKEN` 和可选的 `WEVORA_API_URL`；真实模式只输出计数和状态，不打印消息正文。
- `mcp-config.example.json`：接入 Claude Desktop、Cursor、ZCode、DeepSeek Harness 等支持 MCP 的客户端时的配置骨架。把 `<ABSOLUTE_PATH_TO_REPO>` 换成本仓库绝对路径，把 token 换成官方应用里的本机 Token；**不要把填好真实 token 的配置提交到 Git**。

MCP 配置的通用格式：

```json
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

`WEVORA_API_URL` 默认 `http://127.0.0.1:5033`；`WEVORA_TIMEOUT_MS` 默认 30000。只允许回环 URL。MCP 客户端必须能在与本机 API 相同的用户环境中启动 `node`（建议 Node 24 LTS）。
