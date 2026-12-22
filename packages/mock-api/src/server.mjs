#!/usr/bin/env node
/**
 * Synthetic, loopback-only mock of the WeVora API v1 contract.
 *
 * It is intentionally independent of WeVora's real engine: no database, no
 * native binaries and no real user data. Use it for SDK/MCP development and
 * contract tests. It is not a substitute for integration testing against the
 * official app.
 */
import http from "node:http";
import { readFileSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import {
  DEMO_AVATAR_PNG_DATA_URL,
  DEMO_CONTACTS,
  DEMO_FILE_BYTES,
  DEMO_FILE_NAME,
  DEMO_GROUP_MEMBERS,
  DEMO_MESSAGES,
  DEMO_PROFILE,
  DEMO_SESSIONS,
  DEMO_SNS_POSTS,
  DEMO_SSE_MESSAGE,
  DEMO_TOKEN,
  FREE_FEATURES,
  IMAGE_MD5,
  PRO_FEATURES,
} from "./data.mjs";

export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 5199;
export const MOCK_VERSION = "0.1.0";

const DEMO_IMAGE = readFileSync(new URL("./demo-image.png", import.meta.url));

class HttpError extends Error {
  constructor(status, code, message, extra = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const bad = (message) => new HttpError(400, "BAD_REQUEST", message);
const notFound = (message) => new HttpError(404, "NOT_FOUND", message);
const proRequired = (featureName) => new HttpError(
  403,
  "PRO_REQUIRED",
  `该内容需要开通 Pro 订阅后查看：${featureName}`,
  { featureName, upgrade: true },
);

const proByFeature = new Map(PRO_FEATURES.map((item) => [item.feature, item.name]));

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(text),
  });
  res.end(text);
}

function sendError(res, error) {
  const body = {
    success: false,
    error: error.message,
    code: error.code,
    ...(error.extra || {}),
  };
  sendJson(res, error.status, body);
}

function bearerMatches(req, token) {
  const match = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || "").trim());
  if (!match) return false;
  const actual = Buffer.from(match[1].trim());
  const expected = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function intParam(url, name, fallback, min, max) {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min || n > max) {
    throw bad(`参数 ${name} 必须是 ${min} 到 ${max} 的整数`);
  }
  return n;
}

function coercedTimestamp(value) {
  if (value === null || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw bad("时间参数必须是非负数字");
  // The real API also accepts YYYYMMDD dates in messages start/end.
  if (n >= 20200101 && n <= 20991231 && n < 946684800) {
    return Math.floor(Date.UTC(Math.floor(n / 10000), Math.floor((n % 10000) / 100) - 1, n % 100) / 1000);
  }
  return Math.trunc(n);
}

function rangeParam(url, name) {
  return coercedTimestamp(url.searchParams.get(name));
}

function clampStr(value) {
  return typeof value === "string" ? value.trim() : "";
}

function classifySession(session) {
  const wxid = String(session.wxid || "");
  if (wxid.startsWith("gh_")) return "official";
  if (wxid.endsWith("@chatroom")) return "group";
  if (wxid === "filehelper") return "filehelper";
  return "person";
}

function classifyMessageType(type) {
  const map = {
    1: "text", 3: "image", 34: "voice", 37: "friend_request", 42: "card",
    43: "video", 47: "sticker", 48: "location", 49: "app", 50: "call",
    10000: "system", 10002: "system", 11000: "system",
  };
  return map[Number(type) || 0] || `type_${Number(type) || 0}`;
}

function contactName(username) {
  return DEMO_CONTACTS.find((contact) => contact.username === username)?.name || "";
}

function formatTime(ts) {
  const d = new Date((Number(ts) || 0) * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

function rawMessages(wxid) {
  return DEMO_MESSAGES[wxid] || [];
}

function sortedSessions() {
  return [...DEMO_SESSIONS].sort((a, b) => Number(b.lastTimestamp) - Number(a.lastTimestamp));
}

function projectMessage(message, tier, { withParsed, baseUrl, talker }) {
  if (tier !== "pro" && message.proFeature) {
    return {
      localId: message.localId,
      serverId: message.serverId,
      createTime: message.createTime,
      type: message.type,
      sender: message.sender,
      isSend: message.isSend,
      content: `[需要开通订阅] ${message.featureName}`,
      pro: true,
      requiredFeature: message.proFeature,
      featureName: message.featureName,
    };
  }

  const out = {
    localId: message.localId,
    serverId: message.serverId,
    createTime: message.createTime,
    type: message.type,
    content: message.content,
    sender: message.sender,
    isSend: message.isSend,
    table: message.table,
  };
  if (tier === "pro" && withParsed && message.parsed) {
    out.parsed = message.parsed;
  }
  if (tier === "pro" && withParsed && message.parsed?.md5) {
    out.media = {
      md5: message.parsed.md5,
      talker,
      originalAvailable: true,
      originalBytes: DEMO_IMAGE.byteLength,
      thumbBytes: DEMO_IMAGE.byteLength,
      mediaUrl: `${baseUrl}/api/v1/media/${message.parsed.md5}?variant=original&talker=${encodeURIComponent(talker)}`,
    };
  }
  if (tier === "pro" && withParsed && message.parsed?.kind === "file" && message.parsed.fileName) {
    out.media = {
      kind: "file",
      fileName: message.parsed.fileName,
      fileSize: message.parsed.fileSize ?? null,
      talker,
      filesUrl: `${baseUrl}/api/v1/media/${encodeURIComponent(talker)}/files/${encodeURIComponent(message.parsed.fileName)}${message.parsed.fileSize ? `?fileSize=${message.parsed.fileSize}` : ""}`,
    };
  }
  return out;
}

function matchesMessageFilters(message, { start, end, type, kinds, afterSeq, search }) {
  if (start && message.createTime < start) return false;
  if (end && message.createTime > end) return false;
  if (type !== null && message.type !== type) return false;
  if (afterSeq && message.createTime <= afterSeq) return false;
  if (search && !message.content.toLowerCase().includes(search.toLowerCase())) return false;
  if (kinds && !kinds.has(String(message.parsed?.kind || "").toLowerCase())) return false;
  return true;
}

function featureCatalog(tier) {
  return {
    tier,
    licensed: tier === "pro",
    media: {
      imageDecryptReady: true,
      note: "图片可下载（`/media/{md5}`，md5 从消息 XML 的 md5 属性中获取）；mock 只提供一张合成示例图片",
    },
    free: FREE_FEATURES.map((item) => ({ ...item })),
    pro: PRO_FEATURES.map((item) => ({ ...item, unlocked: tier === "pro" })),
    note: tier === "pro"
      ? "Pro 功能已开通，全部可用（mock server）。"
      : "当前是免费档：基础消息可用；Pro 内容需要开通订阅（mock server）。",
  };
}

function buildStats({ messages, sessions, sessionsTotal, sessionsScanned, range, parsed }) {
  const byType = {};
  const byKind = {};
  const byDay = {};
  const byHour = new Array(24).fill(0);
  const bySender = {};
  let sent = 0;
  let received = 0;
  let withParsed = 0;
  let minTs = 0;
  let maxTs = 0;
  for (const message of messages) {
    const category = classifyMessageType(message.type);
    byType[category] = (byType[category] || 0) + 1;
    if (message.isSend) sent += 1; else received += 1;
    const ts = Number(message.createTime) || 0;
    if (ts > 0) {
      if (!minTs || ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
      const date = new Date(ts * 1000);
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      byDay[day] = (byDay[day] || 0) + 1;
      byHour[date.getHours()] += 1;
    }
    if (message.sender) bySender[message.sender] = (bySender[message.sender] || 0) + 1;
    if (parsed && message.parsed?.kind) {
      withParsed += 1;
      byKind[message.parsed.kind] = (byKind[message.parsed.kind] || 0) + 1;
    }
  }
  const byKindSessions = {};
  let unreadTotal = 0;
  for (const session of sessions) {
    const kind = classifySession(session);
    byKindSessions[kind] = (byKindSessions[kind] || 0) + 1;
    unreadTotal += Number(session.unread) || 0;
  }
  const peakHour = byHour.some((n) => n > 0) ? byHour.indexOf(Math.max(...byHour)) : null;
  const topSenders = Object.entries(bySender).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([sender, count]) => ({ sender, count }));
  const messagesTotal = messages.length;
  return {
    sampling: {
      sessionsScanned,
      sessionsTotal: sessionsTotal || sessionsScanned,
      full: !sessionsTotal || sessionsScanned >= sessionsTotal,
      note: sessionsTotal && sessionsScanned < sessionsTotal
        ? `只扫描了 ${sessionsScanned}/${sessionsTotal} 个会话（按最近活跃排序），结果仅代表最近活跃的部分会话`
        : "已扫描全部会话",
    },
    ...(range ? { requestedRange: range } : {}),
    messages: {
      total: messagesTotal,
      sent,
      received,
      byType,
      ...(withParsed ? { byKind, withParsed } : {}),
      byDay,
      byHour,
      peakHour,
      topSenders,
      range: minTs ? { from: minTs, to: maxTs } : null,
    },
    sessions: {
      total: sessions.length,
      byKind: byKindSessions,
      unreadTotal,
      topActive: [...sessions].filter((s) => Number(s.lastTimestamp) > 0)
        .sort((a, b) => b.lastTimestamp - a.lastTimestamp).slice(0, 10)
        .map((s) => ({
          wxid: s.wxid,
          kind: classifySession(s),
          lastTimestamp: Number(s.lastTimestamp) || 0,
          summary: String(s.summary || "").slice(0, 60),
          unread: Number(s.unread) || 0,
        })),
    },
    generatedAt: Math.floor(Date.now() / 1000),
  };
}

function encodeAttachmentName(name) {
  return `attachment; filename*=UTF-8''${encodeURIComponent(name)}`;
}

function createHandler({ token, tier, startedAt, getPort }) {
  const getBaseUrl = () => `http://127.0.0.1:${getPort()}`;
  const requirePro = (feature, featureName) => {
    if (tier !== "pro") throw proRequired(featureName || proByFeature.get(feature) || feature);
  };

  async function handle(req, res) {
    const url = new URL(req.url || "/", `http://${DEFAULT_HOST}`);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (req.method !== "GET") {
      res.writeHead(405, { allow: "GET", "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ success: false, error: "mock server 为只读，仅支持 GET", code: "METHOD_NOT_ALLOWED" }));
      return;
    }
    if (path === "/health") {
      sendJson(res, 200, {
        success: true,
        status: "ok",
        version: `mock-${MOCK_VERSION}`,
        uptime: Math.round((Date.now() - startedAt) / 1000),
        db: { connected: true },
      });
      return;
    }

    // Every /api/v1 route requires a bearer token. Query-string tokens are
    // intentionally rejected by the mock so examples do not normalize them.
    if (!path.startsWith("/api/v1/")) throw notFound(`没有这个接口：${path}`);
    if (!bearerMatches(req, token)) {
      throw new HttpError(401, "INVALID_TOKEN", "Token 无效或未提供。请使用 Authorization: Bearer <token> 请求头");
    }

    if (path === "/api/v1/health") {
      sendJson(res, 200, {
        success: true,
        data: {
          version: `mock-${MOCK_VERSION}`,
          uptime: Math.round((Date.now() - startedAt) / 1000),
          api: { host: DEFAULT_HOST, port: getPort() },
          license: { mock: true, licensed: tier === "pro", tier },
          plan: {
            tier,
            licState: tier === "pro" ? "mock_pro" : "mock_free",
            freeFeatures: FREE_FEATURES.map((item) => item.feature),
            ...(tier === "pro"
              ? { proFeatures: PRO_FEATURES.map((item) => item.feature) }
              : { lockedFeatures: PRO_FEATURES.map((item) => item.feature) }),
            note: tier === "pro" ? "Pro 功能已开通（mock）。" : "当前为免费档（mock）。",
          },
          db: { connected: true, account: DEMO_PROFILE.account, sessions: DEMO_SESSIONS.length, status: { ok: true } },
        },
      });
      return;
    }

    if (path === "/api/v1/features") {
      sendJson(res, 200, { success: true, data: featureCatalog(tier) });
      return;
    }

    if (path === "/api/v1/sessions") {
      const limit = intParam(url, "limit", 50, 1, 500);
      const offset = intParam(url, "offset", 0, 0, 1_000_000_000);
      const keyword = clampStr(url.searchParams.get("keyword")).toLowerCase();
      const types = new Set(clampStr(url.searchParams.get("type")).split(",").map((s) => s.trim()).filter(Boolean));
      let list = [...DEMO_SESSIONS];
      if (types.size) list = list.filter((s) => types.has(classifySession(s)));
      if (keyword) {
        list = list.filter((s) => String(s.wxid).toLowerCase().includes(keyword) || String(s.summary || "").toLowerCase().includes(keyword));
      }
      const total = list.length;
      sendJson(res, 200, { success: true, total, limit, offset, data: list.slice(offset, offset + limit).map((s) => ({ ...s })) });
      return;
    }

    if (path === "/api/v1/messages") {
      const wxid = clampStr(url.searchParams.get("wxid"));
      if (!wxid) throw bad("缺少 wxid（会话 id）");
      const limit = intParam(url, "limit", 100, 1, 1000);
      const offset = intParam(url, "offset", 0, 0, 1_000_000_000);
      const start = rangeParam(url, "start");
      const end = rangeParam(url, "end");
      const afterSeqRaw = url.searchParams.get("afterSeq");
      const afterSeq = afterSeqRaw === null || afterSeqRaw === "" ? 0 : Number(afterSeqRaw);
      if (!Number.isFinite(afterSeq) || afterSeq < 0) throw bad("afterSeq 必须是非负数字");
      const typeRaw = url.searchParams.get("type");
      let type = null;
      if (typeRaw !== null && typeRaw !== "") {
        const n = Number(typeRaw);
        if (!Number.isFinite(n) || !Number.isInteger(n)) throw bad("type 必须是数字");
        type = n;
      }
      const kindsRaw = clampStr(url.searchParams.get("kind")).toLowerCase();
      const kinds = kindsRaw ? new Set(kindsRaw.split(",").map((s) => s.trim()).filter(Boolean)) : null;
      const search = clampStr(url.searchParams.get("search"));
      const withParsed = url.searchParams.get("parsed") !== "0";
      const raw = rawMessages(wxid);
      let selected = raw.filter((m) => matchesMessageFilters(m, { start, end, type, kinds, afterSeq, search }));
      selected = selected.sort((a, b) => b.createTime - a.createTime || Number(b.localId) - Number(a.localId));
      const total = selected.length;
      const page = selected.slice(offset, offset + limit);
      const data = page.map((message) => projectMessage(message, tier, {
        withParsed, baseUrl: getBaseUrl(), talker: wxid,
      }));
      const locked = data.filter((m) => m.pro === true);
      const lockedKinds = [...new Set(locked.map((m) => m.requiredFeature))];
      const parsedCount = tier === "pro" && withParsed ? data.filter((m) => m.parsed).length : undefined;
      const nextSeq = afterSeq > 0 ? (page.length ? Math.max(...page.map((m) => m.createTime)) : null) : undefined;
      sendJson(res, 200, {
        success: true,
        wxid,
        total,
        limit,
        offset,
        hasMore: offset + page.length < total,
        ...(search ? { searchMode: "mock" } : {}),
        ...(locked.length
          ? {
            pro: {
              lockedCount: locked.length,
              lockedKinds,
              upgrade: "这些内容需要开通订阅后查看；基础消息（文字/图片/视频/文件）不受影响。",
            },
          }
          : {}),
        ...(parsedCount !== undefined ? { parsedCount } : {}),
        ...(afterSeq > 0 ? { nextSeq } : {}),
        data,
      });
      return;
    }

    if (path === "/api/v1/search") {
      const wxid = clampStr(url.searchParams.get("wxid"));
      const keyword = clampStr(url.searchParams.get("keyword") || url.searchParams.get("q"));
      if (!keyword) throw bad("缺少 keyword（要搜的词）");
      const limit = intParam(url, "limit", 50, 1, 500);
      const since = rangeParam(url, "since");
      const until = rangeParam(url, "until");
      const contains = (message) => `${message.content}\n${JSON.stringify(message.parsed || {})}`.toLowerCase().includes(keyword.toLowerCase());
      if (wxid) {
        const offset = intParam(url, "offset", 0, 0, 1_000_000_000);
        const matches = rawMessages(wxid).filter((m) => contains(m) && (!since || m.createTime >= since) && (!until || m.createTime <= until))
          .sort((a, b) => b.createTime - a.createTime);
        const page = matches.slice(offset, offset + limit);
        sendJson(res, 200, {
          success: true, scope: "session", wxid, keyword, count: page.length, total: matches.length, searchMode: "mock",
          data: page.map((m) => projectMessage(m, tier, { withParsed: tier === "pro", baseUrl: getBaseUrl(), talker: wxid })),
        });
        return;
      }
      requirePro("pro.searchGlobal", "跨会话搜索");
      const perSession = intParam(url, "perSession", 5, 1, 50);
      const maxSessions = intParam(url, "maxSessions", 300, 1, 2000);
      // Validate the optional budget so clients do not get silently ignored values.
      intParam(url, "dllBudget", 8, 0, 20);
      const sessions = sortedSessions().slice(0, maxSessions);
      const hits = [];
      for (const session of sessions) {
        const inSession = rawMessages(session.wxid).filter((m) => contains(m)
          && (!since || m.createTime >= since) && (!until || m.createTime <= until))
          .sort((a, b) => b.createTime - a.createTime).slice(0, perSession);
        for (const message of inSession) {
          hits.push({
            wxid: session.wxid,
            sessionName: session.summary,
            isGroup: session.isGroup,
            localId: message.localId,
            serverId: message.serverId,
            createTime: message.createTime,
            type: message.type,
            content: message.content,
            sender: message.sender,
            matchedByDecompress: false,
          });
        }
      }
      hits.sort((a, b) => b.createTime - a.createTime);
      sendJson(res, 200, {
        success: true, keyword, count: Math.min(hits.length, limit), scannedSessions: sessions.length,
        truncated: hits.length >= limit, longMessageBudget: 0, longMessageComplete: true,
        note: "mock server：合成搜索结果，不代表真实微信数据", data: hits.slice(0, limit),
      });
      return;
    }

    if (path === "/api/v1/contacts") {
      const limit = intParam(url, "limit", 100, 1, 500);
      const offset = intParam(url, "offset", 0, 0, 1_000_000_000);
      const keyword = clampStr(url.searchParams.get("keyword")).toLowerCase();
      let list = [...DEMO_CONTACTS];
      if (keyword) list = list.filter((contact) => Object.values(contact).some((value) => String(value).toLowerCase().includes(keyword)));
      sendJson(res, 200, { success: true, limit, offset, data: list.slice(offset, offset + limit).map((contact) => ({ ...contact })) });
      return;
    }

    if (path.startsWith("/api/v1/contacts/")) {
      const encoded = path.slice("/api/v1/contacts/".length);
      if (encoded && !encoded.includes("/")) {
        const wxid = decodeURIComponent(encoded);
        sendJson(res, 200, { success: true, data: DEMO_CONTACTS.find((contact) => contact.username === wxid) || null });
        return;
      }
    }

    if (path === "/api/v1/group-members") {
      const wxid = clampStr(url.searchParams.get("wxid"));
      if (!wxid) throw bad("缺少 wxid（群聊 id，以 @chatroom 结尾）");
      const members = DEMO_GROUP_MEMBERS[wxid] || [];
      sendJson(res, 200, { success: true, wxid, count: members.length, data: members.map((member) => ({ ...member })) });
      return;
    }

    if (path === "/api/v1/profile") {
      const avatar = url.searchParams.get("avatar") !== "0";
      sendJson(res, 200, {
        success: true,
        data: {
          ...DEMO_PROFILE,
          ...(avatar ? { avatar: DEMO_AVATAR_PNG_DATA_URL } : {}),
          wechat: { found: true, version: "4.2.0.13 (mock)", compat: { supported: true, note: "合成数据" } },
        },
      });
      return;
    }

    // File downloads must be checked before the generic image md5 route.
    const fileMatch = /^\/api\/v1\/media\/([^/]+)\/files\/(.+)$/.exec(path);
    if (fileMatch) {
      const talker = decodeURIComponent(fileMatch[1]);
      const fileName = decodeURIComponent(fileMatch[2]);
      if (!fileName) throw bad("缺少文件名");
      if (fileName !== DEMO_FILE_NAME || talker !== "demo_room_42@chatroom") {
        throw notFound(`mock 中没有这个文件：${fileName}`);
      }
      res.writeHead(200, {
        "content-type": "text/csv; charset=utf-8",
        "content-length": DEMO_FILE_BYTES.byteLength,
        "cache-control": "no-store",
        "x-file-name": encodeURIComponent(fileName),
        ...(url.searchParams.get("download") === "1" ? { "content-disposition": encodeAttachmentName(fileName) } : {}),
      });
      res.end(DEMO_FILE_BYTES);
      return;
    }

    if (path.startsWith("/api/v1/media/")) {
      const id = decodeURIComponent(path.slice("/api/v1/media/".length));
      const md5 = clampStr(url.searchParams.get("md5")) || id;
      if (!/^[0-9a-fA-F]{16,64}$/.test(md5)) throw bad("media id 必须是图片 md5（16~64 位 hex）");
      if (md5.toLowerCase() !== IMAGE_MD5) throw notFound("mock 中只有一张合成图片；请使用演示消息里的 md5");
      const requested = url.searchParams.get("variant");
      const variant = requested === "thumb" ? "thumb" : "original";
      res.writeHead(200, {
        "content-type": "image/png",
        "content-length": DEMO_IMAGE.byteLength,
        "cache-control": "no-store",
        "x-media-variant": variant,
        "x-media-bytes": String(DEMO_IMAGE.byteLength),
        "x-media-original-available": "true",
      });
      res.end(DEMO_IMAGE);
      return;
    }

    if (path === "/api/v1/sns" || path === "/api/v1/sns/timeline") {
      requirePro("pro.sns", "朋友圈");
      const limit = intParam(url, "limit", 20, 1, 200);
      const offset = intParam(url, "offset", 0, 0, 1_000_000_000);
      const username = clampStr(url.searchParams.get("username") || url.searchParams.get("wxid"));
      const keyword = clampStr(url.searchParams.get("keyword") || url.searchParams.get("search")).toLowerCase();
      const since = rangeParam(url, "since");
      const until = rangeParam(url, "until");
      let posts = DEMO_SNS_POSTS.filter((post) => (!username || post.username === username)
        && (!keyword || post.text.toLowerCase().includes(keyword) || JSON.stringify(post.link || "").toLowerCase().includes(keyword))
        && (!since || post.createTime >= since) && (!until || post.createTime <= until));
      const total = posts.length;
      sendJson(res, 200, { success: true, total, limit, offset, data: posts.slice(offset, offset + limit).map((post) => ({ ...post })) });
      return;
    }

    if (path === "/api/v1/sns/stats") {
      requirePro("pro.sns", "朋友圈");
      const posts = DEMO_SNS_POSTS;
      const byUserMap = new Map();
      for (const post of posts) byUserMap.set(post.username, (byUserMap.get(post.username) || 0) + 1);
      const times = posts.map((post) => post.createTime);
      sendJson(res, 200, {
        success: true,
        data: {
          total: posts.length,
          users: byUserMap.size,
          firstTime: Math.min(...times),
          lastTime: Math.max(...times),
          withMedia: posts.filter((post) => post.mediaCount > 0).length,
          withLink: posts.filter((post) => post.link).length,
          byUser: [...byUserMap].map(([username, count]) => ({ username, count })).sort((a, b) => b.count - a.count),
        },
      });
      return;
    }

    if (path === "/api/v1/export") {
      requirePro("pro.export", "结构化导出");
      const wxid = clampStr(url.searchParams.get("wxid"));
      if (!wxid) throw bad("缺少 wxid（要导出的会话 id）");
      const requestedFormat = (clampStr(url.searchParams.get("format")) || "json").toLowerCase();
      if (!["json", "md", "markdown"].includes(requestedFormat)) throw bad("format 只支持 json、md 或 markdown");
      const isMd = requestedFormat !== "json";
      const limit = intParam(url, "limit", 1000, 1, 5000);
      const start = rangeParam(url, "start");
      const end = rangeParam(url, "end");
      const all = rawMessages(wxid).filter((m) => (!start || m.createTime >= start) && (!end || m.createTime <= end))
        .sort((a, b) => a.createTime - b.createTime || Number(a.localId) - Number(b.localId));
      const messages = all.slice(0, limit).map((m) => {
        const senderName = m.isSend ? "我" : contactName(m.sender);
        return {
          localId: m.localId, createTime: m.createTime, createTimeText: formatTime(m.createTime),
          type: m.type, isSend: m.isSend, sender: m.sender, senderName, content: m.content,
          ...(m.parsed ? { parsed: m.parsed } : {}),
        };
      });
      const session = DEMO_SESSIONS.find((s) => s.wxid === wxid) || { wxid };
      if (isMd) {
        const lines = [`# 会话记录：${session.summary || wxid}`, "", `- 会话：${wxid}`, `- 消息条数：${messages.length}`, ""];
        for (const message of messages) {
          const who = message.senderName || message.sender || "对方";
          lines.push(`## ${message.createTimeText} · ${who}`, "", message.content, "");
        }
        const text = lines.join("\n");
        res.writeHead(200, {
          "content-type": "text/markdown; charset=utf-8",
          "content-disposition": encodeAttachmentName(`${session.summary || wxid}-${new Date().toISOString().slice(0, 10)}.md`),
          "cache-control": "no-store",
          "content-length": Buffer.byteLength(text),
        });
        res.end(text);
        return;
      }
      sendJson(res, 200, {
        success: true,
        session: { wxid, summary: session.summary || "", lastTimestamp: Number(session.lastTimestamp) || 0, isGroup: !!session.isGroup },
        count: messages.length,
        truncated: all.length >= limit,
        ...(all.length >= limit ? { limitNote: `已达上限 ${limit} 条，如需更早消息请用 start/end 分段导出` } : {}),
        data: messages,
      });
      return;
    }

    if (path === "/api/v1/stats") {
      requirePro("pro.batch", "批量与统计");
      const wxid = clampStr(url.searchParams.get("wxid"));
      const sessionBudget = intParam(url, "sessions", 20, 1, 200);
      const msgLimit = intParam(url, "limit", 200, 1, 1000);
      const start = rangeParam(url, "start");
      const end = rangeParam(url, "end");
      const allSessions = sortedSessions();
      let scopeSessions;
      if (wxid) scopeSessions = allSessions.filter((s) => s.wxid === wxid);
      else scopeSessions = allSessions.slice(0, sessionBudget);
      const scannedMessages = [];
      for (const session of scopeSessions) {
        const msgs = rawMessages(session.wxid).filter((m) => (!start || m.createTime >= start) && (!end || m.createTime <= end))
          .sort((a, b) => b.createTime - a.createTime).slice(0, msgLimit);
        scannedMessages.push(...msgs);
      }
      const stats = buildStats({
        messages: scannedMessages,
        sessions: wxid ? (scopeSessions.length ? scopeSessions : [{ wxid }]) : allSessions,
        sessionsTotal: wxid ? 1 : allSessions.length,
        sessionsScanned: wxid ? 1 : scopeSessions.length,
        range: start || end ? { from: start || null, to: end || null } : null,
        parsed: true,
      });
      sendJson(res, 200, { success: true, scope: wxid ? "session" : "account", ...(wxid ? { wxid } : {}), ...stats });
      return;
    }

    if (path === "/api/v1/push/messages") {
      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
        "x-accel-buffering": "no",
      });
      res.write(": connected\n\n");
      const timers = [];
      const sendDemoEvent = () => {
        if (res.writableEnded || res.destroyed) return;
        res.write(`event: messages\ndata: ${JSON.stringify({ wxid: "wxid_demo_alice", messages: [DEMO_SSE_MESSAGE] })}\n\n`);
      };
      timers.push(setTimeout(sendDemoEvent, 30));
      const heartbeat = setInterval(() => {
        if (!res.writableEnded && !res.destroyed) res.write(": ping\n\n");
      }, 20_000);
      heartbeat.unref?.();
      timers.push(heartbeat);
      const cleanup = () => {
        for (const timer of timers) { clearTimeout(timer); clearInterval(timer); }
      };
      req.on("close", cleanup);
      res.on("close", cleanup);
      return;
    }

    throw notFound(`没有这个接口：/${path.replace(/^\/+/, "")}`);
  }

  return (req, res) => {
    handle(req, res).catch((error) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (error instanceof HttpError) {
        sendError(res, error);
      } else {
        sendError(res, new HttpError(500, "INTERNAL", `mock server 内部错误：${error?.message || error}`));
      }
    });
  };
}

/**
 * Start a synthetic WeVora API mock.
 * @param {{port?:number, token?:string, tier?:'free'|'pro'}} options
 */
export async function startMockServer(options = {}) {
  const host = DEFAULT_HOST;
  const port = options.port ?? DEFAULT_PORT;
  const token = options.token ?? DEMO_TOKEN;
  const tier = options.tier ?? "pro";
  if (tier !== "free" && tier !== "pro") throw new Error("tier 只能是 free 或 pro");
  if (!token) throw new Error("mock token 不能为空");
  const startedAt = Date.now();
  let server;
  server = http.createServer(createHandler({
    token,
    tier,
    startedAt,
    getPort: () => {
      const address = server.address();
      return typeof address === "object" && address ? address.port : port;
    },
  }));
  await new Promise((resolve, reject) => {
    const onError = (error) => reject(error);
    server.once("error", onError);
    server.listen(port, host, () => {
      server.off("error", onError);
      resolve();
    });
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("mock server 未获取到监听端口");
  return {
    server,
    host,
    port: address.port,
    url: `http://${host}:${address.port}`,
    token,
    tier,
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

export { HttpError };
