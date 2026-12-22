# 教程 3：没有微信也能开发——mock 数据与 CI 里的用法

> 面向：不想碰真实数据就想写代码/跑测试的开发者，以及要在 CI 里验证 MCP 客户端的团队

`wevora-mock-api` 是官方契约的**合成实现**：只监听 `127.0.0.1`、固定演示数据、支持 `pro` 与 `free` 两档。
它不读微信、不需要 Token、不访问外网，适合本地开发、演示和自动化测试。

## 1. 起一个 mock API

```bash
npm i wevora-mock-api@0.1.0
npx wevora-mock-api --port 5199 --tier pro
```

输出会给出监听地址与**演示 token**：

```
WeVora mock API listening on http://127.0.0.1:5199 (tier=pro)
Demo bearer token: wevora_demo_token  # 仅用于本地 mock，不是官方 token
```

参数：`--port <0-65535>`（0 = 随机端口）、`--tier pro|free`、`--token <演示 token>`。

## 2. 让 MCP 连 mock（两种姿势）

**姿势 A：一行 `--mock`（进程内起 mock，最省事）**

```bash
npx -y wevora-mcp@0.1.0 --mock
```

**姿势 B：自己起 mock，再让 MCP 指过去**

```json
{
  "mcpServers": {
    "wevora-mock": {
      "command": "npx",
      "args": ["-y", "wevora-mcp@0.1.0"],
      "env": {
        "WEVORA_API_URL": "http://127.0.0.1:5199",
        "WEVORA_API_TOKEN": "wevora_demo_token"
      }
    }
  }
}
```

## 3. 在代码里先起 mock 再测

```ts
import { startMockServer } from "wevora-mock-api/src/server.mjs";
import { WevoraClient } from "wevora-agent-sdk";

const mock = await startMockServer({ port: 0, tier: "pro" });  // 随机端口
const client = new WevoraClient({ baseUrl: mock.url, token: mock.token });

const sessions = await client.listSessions({ limit: 2 });
console.log(sessions.data.length);      // 合成数据
await mock.close();
```

## 4. 验证免费档的 PRO_REQUIRED

```ts
const free = await startMockServer({ port: 0, tier: "free" });
const c = new WevoraClient({ baseUrl: free.url, token: free.token });
await c.listSessions();                  // 正常
await c.getSnsTimeline();                // 应抛 PRO_REQUIRED
await free.close();
```

这条路径正好覆盖"免费档基础可用、进阶返回 403"的契约行为，适合放进 CI。

## 5. CI 里的最小检查清单

```bash
npm i wevora-mcp@0.1.0
npx -y wevora-mcp@0.1.0 --mock --help        # 1. 能启动
node -e "require('child_process')"           # 2. 用你的 MCP 客户端连它做一次 listTools
```

对 Agent 客户端做端到端冒烟时，建议断言：

1. `tools/list` 返回 **14** 个工具；
2. `wevora_health` 返回 `status: "ok"`；
3. `wevora_list_sessions` 能拿到合成 `wxid`；
4. 免费档下 Pro 工具返回错误信息里包含 `PRO_REQUIRED`。

## 6. 注意事项

- mock 的演示 token 只能用于 mock，**绝不要**写进真实客户端配置。
- mock 数据是合成的（含一张演示图片、CSV、SSE 流），不要拿它做业务判断。
- 真实能力（数据库解密、Pro 判定）都在官方应用里，mock 只对齐**接口形状**。
