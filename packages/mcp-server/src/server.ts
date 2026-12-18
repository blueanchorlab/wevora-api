import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
} from "@modelcontextprotocol/sdk/types.js";
import type { WevoraClient } from "wevora-agent-sdk";
import { SERVER_NAME, VERSION } from "./version.js";
import { TOOL_DEFINITIONS, TOOL_HANDLERS, formatToolError } from "./tools.js";

export function createWevoraServer(client: WevoraClient): Server {
  const server = new Server(
    { name: SERVER_NAME, version: VERSION },
    {
      capabilities: { tools: {} },
      instructions:
        "WeVora MCP 把已运行的官方 WeVora API 包装为只读工具。先调用 wevora_status 或 wevora_features 确认本机服务与授权档位，再用 wevora_list_sessions 找 wxid。没有订阅时基础工具可用，高级工具会返回清楚的 PRO_REQUIRED 提示。",
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOL_DEFINITIONS }));

  server.setRequestHandler(CallToolRequestSchema, async (request): Promise<CallToolResult> => {
    const name = request.params.name;
    const definition = TOOL_DEFINITIONS.find((tool) => tool.name === name);
    const handler = TOOL_HANDLERS[name];
    if (!definition || !handler) {
      return { content: [{ type: "text", text: `未知工具：${name}。可用工具：${TOOL_DEFINITIONS.map((tool) => tool.name).join(", ")}` }], isError: true };
    }
    try {
      const args = request.params.arguments ?? {};
      return await handler(client, args as Record<string, unknown>);
    } catch (error) {
      return formatToolError(error);
    }
  });

  return server;
}
