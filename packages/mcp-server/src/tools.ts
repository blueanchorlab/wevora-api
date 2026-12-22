import {
  WevoraApiError,
  WevoraConfigError,
  WevoraNetworkError,
  type WevoraClient,
} from "wevora-agent-sdk";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";

type Args = Record<string, unknown>;
type Handler = (client: WevoraClient, args: Args) => Promise<CallToolResult>;

class ToolInputError extends Error {}

const PRO_URL = "https://wevora.me/wevora-api/?utm_source=mcp&utm_medium=tool_error&utm_campaign=pro#tier-title";
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function requiredString(args: Args, name: string): string {
  const value = args[name];
  if (typeof value !== "string" || !value.trim()) throw new ToolInputError(`缺少必填字符串参数 ${name}`);
  return value.trim();
}

function optionalString(args: Args, name: string): string | undefined {
  const value = args[name];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new ToolInputError(`参数 ${name} 必须是字符串`);
  return value.trim() || undefined;
}

function optionalInteger(args: Args, name: string): number | undefined {
  const value = args[name];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value)) throw new ToolInputError(`参数 ${name} 必须是整数`);
  return value;
}

function optionalBoolean(args: Args, name: string): boolean | undefined {
  const value = args[name];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "boolean") throw new ToolInputError(`参数 ${name} 必须是布尔值`);
  return value;
}

function jsonResult(value: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function textResult(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

/** Convert any thrown value into a model-readable MCP tool error without leaking secrets. */
export function formatToolError(error: unknown): CallToolResult {
  let text: string;
  if (error instanceof WevoraApiError) {
    if (error.isUpgradeRequired) {
      const name = error.featureName ?? error.feature ?? "Pro 功能";
      text = `🔒 ${name} 需要 WeVora Pro 订阅（PRO_REQUIRED）。基础功能仍然可用。\n升级说明：${PRO_URL}\n服务端信息：${error.apiMessage}`;
    } else if (error.code === "INVALID_TOKEN") {
      text = "WeVora API 拒绝了本机 Token（INVALID_TOKEN）。请从官方应用重新复制 token，并更新 WEVORA_API_TOKEN 后重启 MCP 客户端。";
    } else {
      text = `WeVora API 错误 [${error.code}]（HTTP ${error.status}）：${error.apiMessage}`;
    }
  } else if (error instanceof WevoraNetworkError) {
    text = `无法访问 WeVora API：${error.message}\n请确认官方 WeVora API 应用正在运行、已连接本机数据库，并检查 WEVORA_API_URL 与 WEVORA_API_TOKEN。`;
  } else if (error instanceof WevoraConfigError) {
    text = `WeVora Agent Kit 配置错误：${error.message}`;
  } else if (error instanceof ToolInputError) {
    text = `工具参数错误：${error.message}`;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    text = `工具执行失败：${message}`;
  }
  return { content: [{ type: "text", text }], isError: true };
}

const SESSION_PROPERTIES = {
  limit: { type: "integer", minimum: 1, maximum: 500, description: "每页数量，默认 50" },
  offset: { type: "integer", minimum: 0, description: "偏移量，默认 0" },
  keyword: { type: "string", description: "按 wxid 或摘要模糊过滤" },
  type: { type: "string", description: "会话类型筛选，逗号分隔：official,group,person,filehelper,other" },
};

const MESSAGE_PROPERTIES = {
  wxid: { type: "string", description: "会话 id（从 wevora_list_sessions 取得）" },
  limit: { type: "integer", minimum: 1, maximum: 1000, description: "每页数量，默认 100" },
  offset: { type: "integer", minimum: 0, description: "偏移量，默认 0" },
  start: { type: "integer", minimum: 0, description: "起始时间（Unix 秒或 YYYYMMDD）" },
  end: { type: "integer", minimum: 0, description: "结束时间（Unix 秒或 YYYYMMDD）" },
  type: { type: "integer", description: "微信消息类型编号，如 1=文本、3=图片、49=应用消息" },
  kind: { type: "string", description: "结构化类型筛选，如 image,file,link,forward；逗号分隔多项" },
  afterSeq: { type: "integer", minimum: 1, description: "只取 createTime 大于该值的消息，用于增量翻页" },
  search: { type: "string", description: "会话内搜索关键词" },
  parsed: { type: "boolean", description: "是否返回 parsed 结构化字段；仅 Pro 生效，默认 true，传 false 可省流量" },
};

export const TOOL_DEFINITIONS: Tool[] = [
  {
    name: "wevora_health",
    title: "WeVora API 探活",
    description: "【免费】检查本机 WeVora API 是否在运行（GET /health）。返回版本、运行时长和数据库连接状态。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_status",
    title: "WeVora 授权与数据库状态",
    description: "【免费】查看当前授权档位、可用/未解锁功能、数据库状态和连接账号摘要（GET /api/v1/health）。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_features",
    title: "WeVora 功能清单",
    description: "【免费】列出免费功能、Pro 功能及当前是否 unlocked（GET /api/v1/features）。不确定某个能力是否可用时先调用它。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_list_sessions",
    title: "列出会话",
    description: "【免费】列出本机会话（按最近活跃排序，可按群/公众号/个人筛选）。先用它找到要读取的 wxid。",
    inputSchema: { type: "object", properties: SESSION_PROPERTIES, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_messages",
    title: "读取会话消息",
    description: "【免费】读取指定会话的消息，默认按时间倒序。基础消息完整返回；免费档遇到合并转发、笔记、引用、链接卡片等 Pro 内容时只会返回带 pro:true 的占位提示。parsed 结构化字段仅 Pro 返回。",
    inputSchema: {
      type: "object",
      properties: MESSAGE_PROPERTIES,
      required: ["wxid"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_search_messages",
    title: "搜索消息",
    description: "【免费 / Pro】传入 wxid 时在单个会话内搜索关键词（免费，base.search）；省略 wxid 时跨会话搜索（Pro: pro.searchGlobal），免费档会返回清晰的 PRO_REQUIRED 提示。",
    inputSchema: {
      type: "object",
      properties: {
        keyword: { type: "string", description: "要搜索的关键词" },
        wxid: { type: "string", description: "可选：仅搜索这个会话；不填则跨会话搜索（Pro）" },
        limit: { type: "integer", minimum: 1, maximum: 500, description: "返回条数上限，默认 50" },
        offset: { type: "integer", minimum: 0, description: "单会话搜索的偏移量" },
        since: { type: "integer", minimum: 0, description: "起始时间（Unix 秒）" },
        until: { type: "integer", minimum: 0, description: "结束时间（Unix 秒）" },
        perSession: { type: "integer", minimum: 1, maximum: 50, description: "跨会话搜索时每个会话最多取几条，默认 5" },
        maxSessions: { type: "integer", minimum: 1, maximum: 2000, description: "跨会话搜索最多扫描多少会话，默认 300" },
        dllBudget: { type: "integer", minimum: 0, maximum: 20, description: "长消息补查预算，默认 8；越大越慢" },
      },
      required: ["keyword"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_list_contacts",
    title: "列出联系人",
    description: "【免费】列出联系人及其资料，可按昵称、备注、别名或 wxid 模糊过滤（GET /api/v1/contacts）。",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 500, description: "默认 100" },
        offset: { type: "integer", minimum: 0, description: "默认 0" },
        keyword: { type: "string", description: "昵称/备注/别名/wxid 模糊搜索" },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_group_members",
    title: "列出群成员",
    description: "【免费】获取一个微信群（wxid 以 @chatroom 结尾）的成员列表，以及各成员的群昵称和群主标记。",
    inputSchema: {
      type: "object",
      properties: { wxid: { type: "string", description: "群聊 id（@chatroom）" } },
      required: ["wxid"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_profile",
    title: "读取当前账号资料",
    description: "【免费】读取当前连接账号的 wxid、昵称、头像和微信版本兼容信息（GET /api/v1/profile）。",
    inputSchema: {
      type: "object",
      properties: { avatar: { type: "boolean", description: "是否返回 base64 头像，默认 true；不需要头像时传 false 可显著减小响应" } },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_media",
    title: "读取本地图片",
    description: "【免费】按 md5 从本机缓存解密并返回一张图片（MCP image content block）。原图需已由微信缓存在本地；失败时会把服务端错误如实返回，不会用缩略图冒充原图。",
    inputSchema: {
      type: "object",
      properties: {
        md5: { type: "string", description: "图片 md5（从消息 parsed.md5 取得）" },
        talker: { type: "string", description: "会话 wxid；请求原图未就绪时用于回退查询" },
        variant: { type: "string", enum: ["auto", "original", "thumb"], description: "图片档位，默认 auto" },
      },
      required: ["md5"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_export_conversation",
    title: "导出会话",
    description: "【Pro】把整段会话导出为 JSON 或 Markdown（pro.export）。免费档会得到 PRO_REQUIRED 提示。默认导出 1000 条，最多 5000 条；更早消息请用 start/end 分段导出。",
    inputSchema: {
      type: "object",
      properties: {
        wxid: { type: "string", description: "要导出的会话 id" },
        format: { type: "string", enum: ["json", "md", "markdown"], description: "json 或 md；默认 json" },
        limit: { type: "integer", minimum: 1, maximum: 5000, description: "最多导出多少条，默认 1000" },
        start: { type: "integer", minimum: 0, description: "起始 Unix 秒" },
        end: { type: "integer", minimum: 0, description: "结束 Unix 秒" },
      },
      required: ["wxid"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_stats",
    title: "消息统计",
    description: "【Pro】统计会话或账号的消息类型、日/时段分布、发送者排行等（pro.batch）。不传 wxid 时按账号级抽样；响应带 sampling 说明，勿把抽样当全量。",
    inputSchema: {
      type: "object",
      properties: {
        wxid: { type: "string", description: "可选：只统计这个会话（精确）；不填则账号级抽样" },
        sessions: { type: "integer", minimum: 1, maximum: 200, description: "账号级统计扫描最近活跃多少个会话，默认 20" },
        limit: { type: "integer", minimum: 1, maximum: 1000, description: "每个会话最多扫描多少条消息，默认 200" },
        start: { type: "integer", minimum: 0, description: "起始 Unix 秒" },
        end: { type: "integer", minimum: 0, description: "结束 Unix 秒" },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_sns",
    title: "朋友圈时间线",
    description: "【Pro】读取朋友圈时间线及其正文、媒体、外链和发帖人信息（pro.sns）。免费档会得到 PRO_REQUIRED 提示。",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 200, description: "每页数量，默认 20" },
        offset: { type: "integer", minimum: 0, description: "偏移量，默认 0" },
        username: { type: "string", description: "按发帖人 wxid 筛选" },
        keyword: { type: "string", description: "正文关键词过滤" },
        since: { type: "integer", minimum: 0, description: "起始 Unix 秒" },
        until: { type: "integer", minimum: 0, description: "结束 Unix 秒" },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "wevora_get_sns_stats",
    title: "朋友圈统计",
    description: "【Pro】统计朋友圈发帖数、发帖人数、时间跨度、带媒体/链接占比和发帖人排行（pro.sns）。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ_ONLY,
  },
];

export const TOOL_HANDLERS: Record<string, Handler> = {
  async wevora_health(client) {
    return jsonResult(await client.health());
  },
  async wevora_status(client) {
    return jsonResult(await client.getStatus());
  },
  async wevora_features(client) {
    return jsonResult(await client.getFeatures());
  },
  async wevora_list_sessions(client, args) {
    return jsonResult(await client.listSessions({
      limit: optionalInteger(args, "limit"),
      offset: optionalInteger(args, "offset"),
      keyword: optionalString(args, "keyword"),
      type: optionalString(args, "type"),
    }));
  },
  async wevora_get_messages(client, args) {
    return jsonResult(await client.getMessages({
      wxid: requiredString(args, "wxid"),
      limit: optionalInteger(args, "limit"),
      offset: optionalInteger(args, "offset"),
      start: optionalInteger(args, "start"),
      end: optionalInteger(args, "end"),
      type: optionalInteger(args, "type"),
      kind: optionalString(args, "kind"),
      afterSeq: optionalInteger(args, "afterSeq"),
      search: optionalString(args, "search"),
      parsed: optionalBoolean(args, "parsed"),
    }));
  },
  async wevora_search_messages(client, args) {
    const wxid = optionalString(args, "wxid");
    const keyword = requiredString(args, "keyword");
    const common = {
      keyword,
      limit: optionalInteger(args, "limit"),
      since: optionalInteger(args, "since"),
      until: optionalInteger(args, "until"),
    };
    if (wxid) {
      return jsonResult(await client.searchMessages({
        ...common,
        wxid,
        offset: optionalInteger(args, "offset"),
      }));
    }
    return jsonResult(await client.searchMessages({
      ...common,
      perSession: optionalInteger(args, "perSession"),
      maxSessions: optionalInteger(args, "maxSessions"),
      dllBudget: optionalInteger(args, "dllBudget"),
    }));
  },
  async wevora_list_contacts(client, args) {
    return jsonResult(await client.listContacts({
      limit: optionalInteger(args, "limit"),
      offset: optionalInteger(args, "offset"),
      keyword: optionalString(args, "keyword"),
    }));
  },
  async wevora_get_group_members(client, args) {
    return jsonResult(await client.getGroupMembers(requiredString(args, "wxid")));
  },
  async wevora_get_profile(client, args) {
    return jsonResult(await client.getProfile({ avatar: optionalBoolean(args, "avatar") }));
  },
  async wevora_get_media(client, args) {
    const variant = optionalString(args, "variant") as "auto" | "original" | "thumb" | undefined;
    if (variant && !["auto", "original", "thumb"].includes(variant)) {
      throw new ToolInputError("variant 只能是 auto、original 或 thumb");
    }
    const media = await client.getMedia(requiredString(args, "md5"), {
      variant,
      talker: optionalString(args, "talker"),
    });
    const mimeType = (media.contentType.split(";")[0] || "application/octet-stream").trim().toLowerCase();
    if (!mimeType.startsWith("image/")) {
      return {
        content: [{
          type: "text",
          text: `WeVora API 返回的不是模型可直接查看的图片类型：${mimeType}（${media.byteLength} bytes）。例如 wxgf 私有格式暂不能作为 MCP image 返回；可改用其他工具在本机转换。`,
        }],
        isError: true,
      };
    }
    return {
      content: [
        { type: "image", data: Buffer.from(media.bytes).toString("base64"), mimeType },
        { type: "text", text: `已返回本机图片：${mimeType} · ${media.byteLength} bytes。内容来自 WeVora API 本机缓存，未上传到云端。` },
      ],
    };
  },
  async wevora_export_conversation(client, args) {
    const wxid = requiredString(args, "wxid");
    const format = optionalString(args, "format");
    if (format && !["json", "md", "markdown"].includes(format)) {
      throw new ToolInputError("format 只能是 json、md 或 markdown");
    }
    const common = {
      wxid,
      limit: optionalInteger(args, "limit"),
      start: optionalInteger(args, "start"),
      end: optionalInteger(args, "end"),
    };
    if (format === "md" || format === "markdown") {
      const result = await client.exportConversation({ ...common, format });
      return textResult(result.text);
    }
    return jsonResult(await client.exportConversation({ ...common, format: "json" }));
  },
  async wevora_get_stats(client, args) {
    return jsonResult(await client.getStats({
      wxid: optionalString(args, "wxid"),
      sessions: optionalInteger(args, "sessions"),
      limit: optionalInteger(args, "limit"),
      start: optionalInteger(args, "start"),
      end: optionalInteger(args, "end"),
    }));
  },
  async wevora_get_sns(client, args) {
    return jsonResult(await client.getSnsTimeline({
      limit: optionalInteger(args, "limit"),
      offset: optionalInteger(args, "offset"),
      username: optionalString(args, "username"),
      keyword: optionalString(args, "keyword"),
      since: optionalInteger(args, "since"),
      until: optionalInteger(args, "until"),
    }));
  },
  async wevora_get_sns_stats(client) {
    return jsonResult(await client.getSnsStats());
  },
};
