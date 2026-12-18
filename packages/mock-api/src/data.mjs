/**
 * 100% synthetic data for the mock server. None of these names, accounts,
 * messages or Moments are real user data.
 */

export const DEMO_TOKEN = "wevora_demo_token";
export const IMAGE_MD5 = "d41d8cd98f00b204e9800998ecf8427e";
export const DEMO_FILE_NAME = "demo-report.csv";
export const DEMO_FILE_BYTES = Buffer.from(
  "名称,数值\n合成条目 A,10\n合成条目 B,20\n",
  "utf8",
);
export const DEMO_FILE_SIZE = DEMO_FILE_BYTES.byteLength;

export const FREE_FEATURES = [
  { feature: "base.sessions", name: "会话列表", desc: "列出会话及最后一条消息摘要" },
  { feature: "base.messages", name: "基础消息", desc: "文字、图片、视频、文件、语音、表情、系统消息" },
  { feature: "base.contacts", name: "联系人", desc: "联系人列表与资料" },
  { feature: "base.groups", name: "群成员", desc: "群成员列表与群昵称" },
  { feature: "base.media", name: "图片下载", desc: "按 md5 获取本地图片" },
  { feature: "base.push", name: "实时推送", desc: "SSE 新消息推送（基础消息）" },
  { feature: "base.search", name: "关键词搜索", desc: "在单个会话内搜索关键词" },
];

export const PRO_FEATURES = [
  { feature: "pro.sns", name: "朋友圈", desc: "朋友圈时间线、正文、媒体、外链与发帖统计" },
  { feature: "pro.forward", name: "合并转发的聊天记录", desc: "展开合并转发，取出里面的每一条消息" },
  { feature: "pro.note", name: "微信笔记", desc: "笔记卡片全文（富文本分段 + 媒体项）" },
  { feature: "pro.quote", name: "引用消息", desc: "引用消息的原文内容" },
  { feature: "pro.link", name: "链接卡片", desc: "分享链接的标题、描述、封面" },
  { feature: "pro.miniprogram", name: "小程序卡片", desc: "小程序消息的标题、图标、页面路径" },
  { feature: "pro.channel", name: "视频号", desc: "视频号消息的标题、封面、作者" },
  { feature: "pro.searchGlobal", name: "跨会话搜索", desc: "一次搜索多个会话" },
  { feature: "pro.export", name: "结构化导出", desc: "把会话导出成 JSON 或 Markdown" },
  { feature: "pro.batch", name: "批量与统计", desc: "跨会话批量取数、消息统计聚合" },
];

const DEMO_SELF = {
  wxid: "wxid_demo_self",
  displayName: "本地数据演示账号",
};

export const DEMO_SESSIONS = [
  {
    wxid: "wxid_demo_alice",
    username: "wxid_demo_alice",
    isGroup: false,
    lastTimestamp: 1797588000,
    sortTimestamp: 1797588000,
    summary: "周五下班一起吃火锅吗？",
    unread: 1,
  },
  {
    wxid: "demo_room_42@chatroom",
    username: "demo_room_42@chatroom",
    isGroup: true,
    lastTimestamp: 1797499800,
    sortTimestamp: 1797499800,
    summary: "项目周会（演示群）",
    unread: 0,
  },
  {
    wxid: "gh_demo_weekly",
    username: "gh_demo_weekly",
    isGroup: false,
    lastTimestamp: 1797390900,
    sortTimestamp: 1797390900,
    summary: "合成周刊：本周更新摘要",
    unread: 0,
  },
  {
    wxid: "filehelper",
    username: "filehelper",
    isGroup: false,
    lastTimestamp: 1797300000,
    sortTimestamp: 1797300000,
    summary: "文件传输助手（演示会话）",
    unread: 0,
  },
];

export const DEMO_CONTACTS = [
  {
    username: "wxid_demo_alice",
    name: "演示联系人 Alice",
    nickname: "Alice",
    remark: "",
    alias: "demo_alice",
    type: 1,
    isGroup: false,
    isOfficial: false,
  },
  {
    username: "wxid_demo_bob",
    name: "供应商 Bob（演示）",
    nickname: "Bob",
    remark: "供应商 Bob（演示）",
    alias: "demo_bob",
    type: 1,
    isGroup: false,
    isOfficial: false,
  },
  {
    username: DEMO_SELF.wxid,
    name: DEMO_SELF.displayName,
    nickname: "演示号",
    remark: "",
    alias: "demo_self",
    type: 1,
    isGroup: false,
    isOfficial: false,
  },
  {
    username: "demo_room_42@chatroom",
    name: "项目周会（演示群）",
    nickname: "",
    remark: "",
    alias: "",
    type: 2,
    isGroup: true,
    isOfficial: false,
  },
  {
    username: "gh_demo_weekly",
    name: "合成周刊（演示公众号）",
    nickname: "",
    remark: "",
    alias: "",
    type: 3,
    isGroup: false,
    isOfficial: true,
  },
];

export const DEMO_GROUP_MEMBERS = {
  "demo_room_42@chatroom": [
    { username: "wxid_demo_alice", name: "Alice", nickname: "Alice", isOwner: true },
    { username: "wxid_demo_bob", name: "Bob", nickname: "Bob", isOwner: false },
    { username: DEMO_SELF.wxid, name: "本地数据演示账号", nickname: "演示号", isOwner: false },
  ],
};

export const DEMO_PROFILE = {
  wxid: DEMO_SELF.wxid,
  account: "demo_account",
  nickname: "本地数据演示账号",
  alias: "demo_self",
  remark: "",
  displayName: DEMO_SELF.displayName,
  avatarUrl: "",
  source: "mock",
};

/**
 * Raw synthetic messages. `proFeature`/`featureName` are fixture metadata used
 * only by the mock to demonstrate tier behavior; they are never returned raw.
 */
export const DEMO_MESSAGES = {
  "wxid_demo_alice": [
    {
      localId: 101,
      serverId: 700101,
      createTime: 1797587700,
      type: 1,
      content: "周五下班一起吃火锅吗？",
      sender: "wxid_demo_alice",
      isSend: false,
      table: "message_0",
    },
    {
      localId: 102,
      serverId: 700102,
      createTime: 1797587760,
      type: 1,
      content: "好呀，七点见。",
      sender: DEMO_SELF.wxid,
      isSend: true,
      table: "message_0",
    },
    {
      localId: 103,
      serverId: 700103,
      createTime: 1797587800,
      type: 3,
      content: `<msg><img md5="${IMAGE_MD5}" /></msg>`,
      sender: DEMO_SELF.wxid,
      isSend: true,
      table: "message_0",
      parsed: { kind: "image", md5: IMAGE_MD5, size: 1024 },
    },
    {
      localId: 104,
      serverId: 700104,
      createTime: 1797587900,
      type: 49,
      content: "<msg><appmsg><title>项目周会纪要</title><type>19</type></appmsg></msg>",
      sender: "wxid_demo_alice",
      isSend: false,
      table: "message_0",
      proFeature: "pro.forward",
      featureName: "合并转发的聊天记录",
      parsed: { kind: "forward", title: "项目周会纪要", itemCount: 3 },
    },
  ],
  "demo_room_42@chatroom": [
    {
      localId: 201,
      serverId: 800201,
      createTime: 1797499000,
      type: 1,
      content: "周会改到下午三点，大家留意。",
      sender: DEMO_SELF.wxid,
      isSend: true,
      table: "message_1",
    },
    {
      localId: 202,
      serverId: 800202,
      createTime: 1797499500,
      type: 49,
      content: "<msg><appmsg><title>项目周会纪要</title><type>19</type></appmsg></msg>",
      sender: "wxid_demo_bob",
      isSend: false,
      table: "message_1",
      proFeature: "pro.forward",
      featureName: "合并转发的聊天记录",
      parsed: { kind: "forward", title: "项目周会纪要", itemCount: 6 },
    },
    {
      localId: 203,
      serverId: 800203,
      createTime: 1797499800,
      type: 49,
      content: `<msg><appmsg><title>${DEMO_FILE_NAME}</title><type>6</type></appmsg></msg>`,
      sender: "wxid_demo_alice",
      isSend: false,
      table: "message_1",
      parsed: { kind: "file", fileName: DEMO_FILE_NAME, fileSize: DEMO_FILE_SIZE },
    },
  ],
  "gh_demo_weekly": [
    {
      localId: 301,
      serverId: 900301,
      createTime: 1797390700,
      type: 1,
      content: "【合成周刊】本周更新摘要（演示数据）",
      sender: "gh_demo_weekly",
      isSend: false,
      table: "message_2",
    },
    {
      localId: 302,
      serverId: 900302,
      createTime: 1797390900,
      type: 49,
      content: "<msg><appmsg><title>本地 AI 工作流</title><type>5</type></appmsg></msg>",
      sender: "gh_demo_weekly",
      isSend: false,
      table: "message_2",
      proFeature: "pro.link",
      featureName: "链接卡片",
      parsed: { kind: "link", title: "本地 AI 工作流", url: "https://example.invalid/article" },
    },
  ],
  filehelper: [
    {
      localId: 401,
      serverId: 910401,
      createTime: 1797300000,
      type: 1,
      content: "文件传输助手（演示会话）",
      sender: "wxid_demo_self",
      isSend: false,
      table: "message_3",
    },
  ],
};

export const DEMO_SNS_POSTS = [
  {
    tid: "9003",
    snsId: "sns_demo_3",
    username: "wxid_demo_alice",
    nickname: "Alice",
    createTime: 1797580000,
    text: "周末去爬山，天气不错。（合成数据）",
    content: "周末去爬山，天气不错。（合成数据）",
    private: false,
    isTop: false,
    location: null,
    media: [{ type: "image", md5: IMAGE_MD5 }],
    mediaCount: 1,
    link: null,
  },
  {
    tid: "9002",
    snsId: "sns_demo_2",
    username: "wxid_demo_bob",
    nickname: "Bob",
    createTime: 1797400000,
    text: "新品到货，欢迎咨询。（合成数据）",
    content: "新品到货，欢迎咨询。（合成数据）",
    private: false,
    isTop: false,
    location: null,
    media: [],
    mediaCount: 0,
    link: { title: "合成演示链接", url: "https://example.invalid/demo" },
  },
  {
    tid: "9001",
    snsId: "sns_demo_1",
    username: DEMO_SELF.wxid,
    nickname: "演示号",
    createTime: 1797300000,
    text: "年度总结更新了。（合成数据）",
    content: "年度总结更新了。（合成数据）",
    private: false,
    isTop: false,
    location: null,
    media: [],
    mediaCount: 0,
    link: null,
  },
];

export const DEMO_SSE_MESSAGE = {
  localId: 199,
  serverId: 709999,
  createTime: 1797588100,
  type: 1,
  content: "这是一条来自 mock server 的合成 SSE 事件。",
  sender: "wxid_demo_alice",
  isSend: false,
  table: "message_0",
};

export const DEMO_AVATAR_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
