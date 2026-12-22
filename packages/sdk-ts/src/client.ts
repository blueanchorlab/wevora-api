import {
  WevoraApiError,
  WevoraConfigError,
  WevoraNetworkError,
} from "./errors.js";
import type {
  ApiStatusResponse,
  Contact,
  ContactListParams,
  ContactListResponse,
  ContactResponse,
  ExportJsonResponse,
  ExportParams,
  ExportTextResult,
  FeaturesResponse,
  FileDownloadParams,
  GroupMembersResponse,
  HealthResponse,
  MediaParams,
  MediaResult,
  MessageListParams,
  MessageListResponse,
  ProfileParams,
  ProfileResponse,
  PushEvent,
  PushParams,
  SearchParams,
  SearchResponse,
  SessionListParams,
  SessionListResponse,
  SnsListResponse,
  SnsParams,
  SnsStatsResponse,
  StatsParams,
  StatsResponse,
} from "./types.js";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | QueryValue[]>;

export interface WevoraClientOptions {
  /** WeVora API service root. Must be a loopback HTTP(S) URL. Default: http://127.0.0.1:5033 */
  baseUrl?: string;
  /** Per-install bearer token. Optional for health(); required for authenticated calls. */
  token?: string;
  /** Request timeout in milliseconds. Default: 30000. */
  timeoutMs?: number;
  /** Injectable fetch implementation, primarily for tests. */
  fetch?: typeof fetch;
}

const DEFAULT_BASE_URL = "http://127.0.0.1:5033";
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 10 * 60_000;

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "localhost"
    || host === "::1"
    || host === "[::1]"
    || host === "127.0.0.1"
    || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
}

/**
 * Normalize and validate a WeVora API base URL.
 *
 * The SDK intentionally refuses non-loopback hosts: WeVora API is a local
 * service, and sending a local token or private data to another host should
 * never happen by accident. Trailing slashes and a trailing /api/v1 are
 * tolerated because people often copy those.
 */
export function normalizeBaseUrl(input: string = DEFAULT_BASE_URL): string {
  let url: URL;
  try {
    url = new URL(String(input).trim());
  } catch {
    throw new WevoraConfigError("baseUrl 不是有效的 URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new WevoraConfigError("baseUrl 必须是 http:// 或 https:// 地址");
  }
  if (url.username || url.password) {
    throw new WevoraConfigError("baseUrl 不能包含用户名或密码");
  }
  if (!isLoopbackHost(url.hostname)) {
    throw new WevoraConfigError(
      "WeVora Agent Kit 只允许回环地址（127.0.0.1 / localhost / ::1）；请不要把本机 Token 发到远端地址",
    );
  }
  url.search = "";
  url.hash = "";
  let pathname = url.pathname.replace(/\/+$/, "");
  if (pathname.endsWith("/api/v1")) pathname = pathname.slice(0, -"/api/v1".length);
  url.pathname = pathname || "/";
  return url.toString().replace(/\/$/, "");
}

function queryText(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "boolean") return value ? "1" : "0";
  return String(value);
}

function appendQuery(searchParams: URLSearchParams, query?: QueryParams): void {
  if (!query) return;
  for (const [key, raw] of Object.entries(query)) {
    const value = Array.isArray(raw) ? raw.map(queryText).filter(Boolean).join(",") : queryText(raw);
    if (value !== undefined) searchParams.set(key, value);
  }
}

function lowercaseHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => { out[key.toLowerCase()] = value; });
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length ? value : undefined;
}

export class WevoraClient {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly #token: string;
  readonly #fetch: typeof fetch;

  constructor(options: WevoraClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.#token = String(options.token ?? "").trim();
    if (/[\r\n]/.test(this.#token)) throw new WevoraConfigError("token 不能包含换行符");
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0 || this.timeoutMs > MAX_TIMEOUT_MS) {
      throw new WevoraConfigError("timeoutMs 必须在 1 到 600000 之间");
    }
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  #requireToken(): string {
    if (!this.#token) {
      throw new WevoraConfigError(
        "缺少 WeVora API token。安装应用后从应用里复制 token，并设置到环境变量 WEVORA_API_TOKEN（或构造 WevoraClient 时传入 token）",
      );
    }
    return this.#token;
  }

  async #raw(
    path: string,
    query?: QueryParams,
    options: { auth?: boolean; accept?: string; signal?: AbortSignal } = {},
  ): Promise<Response> {
    if (!path.startsWith("/")) throw new WevoraConfigError("内部路径必须以 / 开头");
    const auth = options.auth !== false;
    const token = auth ? this.#requireToken() : "";
    const url = new URL(`${this.baseUrl}${path}`);
    appendQuery(url.searchParams, query);
    const headers = new Headers({ Accept: options.accept ?? "application/json" });
    if (auth) headers.set("Authorization", `Bearer ${token}`);

    let signal = options.signal;
    if (this.timeoutMs > 0) {
      const timeout = AbortSignal.timeout(this.timeoutMs);
      signal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    }
    try {
      return await this.#fetch(url, {
        method: "GET",
        headers,
        signal,
        // Never forward a local bearer token to a redirect target.
        redirect: "error",
      });
    } catch (cause) {
      if (options.signal?.aborted) {
        throw new WevoraNetworkError("WeVora API 请求已取消", "ABORTED", { cause });
      }
      if (cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError")) {
        throw new WevoraNetworkError(
          `WeVora API 请求超时（${this.timeoutMs}ms）。请确认应用已启动、数据库已连接，或适当增大 timeoutMs`,
          "TIMEOUT",
          { cause },
        );
      }
      throw new WevoraNetworkError(
        `无法连接 WeVora API（${this.baseUrl}）。请确认官方应用已启动，并确认 baseUrl 与 token 正确`,
        "NETWORK_ERROR",
        { cause },
      );
    }
  }

  #apiError(status: number, body: unknown, fallbackText = ""): WevoraApiError {
    const record = isRecord(body) ? body : undefined;
    const nested = record && isRecord(record.error) ? record.error : undefined;
    const code = stringValue(record?.code) ?? stringValue(nested?.code) ?? `HTTP_${status}`;
    const rawMessage = typeof record?.error === "string"
      ? record.error
      : stringValue(nested?.message) ?? stringValue(record?.message) ?? stringValue(record?.error);
    const apiMessage = rawMessage
      ?? (fallbackText.length && fallbackText.length <= 500 ? fallbackText.trim() : "")
      ?? "WeVora API 请求失败";
    const feature = stringValue(record?.feature) ?? stringValue(nested?.feature);
    const featureName = stringValue(record?.featureName) ?? stringValue(nested?.featureName);
    const upgrade = record?.upgrade === true || nested?.upgrade === true ? true : undefined;
    return new WevoraApiError({
      status,
      code,
      message: `WeVora API 错误 ${status} [${code}]: ${apiMessage}`,
      apiMessage,
      feature,
      featureName,
      upgrade,
      body,
    });
  }

  async #parseJson<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (!response.ok) {
      let body: unknown;
      try { body = text ? JSON.parse(text) : undefined; } catch { /* not JSON */ }
      throw this.#apiError(response.status, body, text);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new WevoraNetworkError("WeVora API 返回的响应不是合法 JSON", "INVALID_RESPONSE");
    }
    if (isRecord(parsed) && parsed.success === false) {
      throw this.#apiError(response.status, parsed, text);
    }
    return parsed as T;
  }

  async #getJson<T>(path: string, query?: QueryParams): Promise<T> {
    const response = await this.#raw(path, query);
    return this.#parseJson<T>(response);
  }

  /** GET /health — unauthenticated liveness probe. */
  async health(): Promise<HealthResponse> {
    const response = await this.#raw("/health", undefined, { auth: false });
    return this.#parseJson<HealthResponse>(response);
  }

  /** GET /api/v1/health — plan, entitlement and database status (requires token). */
  async getStatus(): Promise<ApiStatusResponse> {
    return this.#getJson<ApiStatusResponse>("/api/v1/health");
  }

  /** GET /api/v1/features — Community and Pro feature catalog for this install. */
  async getFeatures(): Promise<FeaturesResponse> {
    return this.#getJson<FeaturesResponse>("/api/v1/features");
  }

  async listSessions(params: SessionListParams = {}): Promise<SessionListResponse> {
    return this.#getJson<SessionListResponse>("/api/v1/sessions", {
      limit: params.limit,
      offset: params.offset,
      keyword: params.keyword,
      type: params.type,
    });
  }

  async getMessages(params: MessageListParams): Promise<MessageListResponse> {
    if (!params?.wxid) throw new WevoraConfigError("getMessages 需要 wxid");
    return this.#getJson<MessageListResponse>("/api/v1/messages", {
      wxid: params.wxid,
      limit: params.limit,
      offset: params.offset,
      start: params.start,
      end: params.end,
      type: params.type,
      kind: params.kind,
      afterSeq: params.afterSeq,
      search: params.search,
      parsed: params.parsed === false ? false : undefined,
    });
  }

  /**
   * Search a single conversation (Community), or all conversations when wxid
   * is omitted (Pro: pro.searchGlobal).
   */
  async searchMessages(params: SearchParams): Promise<SearchResponse> {
    const keyword = params.keyword ?? params.q;
    return this.#getJson<SearchResponse>("/api/v1/search", {
      wxid: params.wxid,
      keyword,
      limit: params.limit,
      offset: params.offset,
      since: params.since,
      until: params.until,
      perSession: params.perSession,
      maxSessions: params.maxSessions,
      dllBudget: params.dllBudget,
    });
  }

  async listContacts(params: ContactListParams = {}): Promise<ContactListResponse> {
    return this.#getJson<ContactListResponse>("/api/v1/contacts", {
      limit: params.limit,
      offset: params.offset,
      keyword: params.keyword,
    });
  }

  async getContact(wxid: string): Promise<ContactResponse> {
    if (!wxid) throw new WevoraConfigError("getContact 需要 wxid");
    return this.#getJson<ContactResponse>(`/api/v1/contacts/${encodeURIComponent(wxid)}`);
  }

  async getGroupMembers(wxid: string): Promise<GroupMembersResponse> {
    if (!wxid) throw new WevoraConfigError("getGroupMembers 需要群聊 wxid");
    return this.#getJson<GroupMembersResponse>("/api/v1/group-members", { wxid });
  }

  async getProfile(params: ProfileParams = {}): Promise<ProfileResponse> {
    return this.#getJson<ProfileResponse>("/api/v1/profile", {
      avatar: params.avatar === false ? false : undefined,
    });
  }

  async #binary(response: Response, fallbackContentType = "application/octet-stream"): Promise<MediaResult> {
    if (!response.ok) {
      const text = await response.text();
      let body: unknown;
      try { body = text ? JSON.parse(text) : undefined; } catch { /* not JSON */ }
      throw this.#apiError(response.status, body, text);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return {
      bytes,
      byteLength: bytes.byteLength,
      contentType: response.headers.get("content-type") ?? fallbackContentType,
      headers: lowercaseHeaders(response.headers),
    };
  }

  /** GET /api/v1/media/{md5} — return decrypted image bytes from the local cache. */
  async getMedia(md5: string, params: MediaParams = {}): Promise<MediaResult> {
    const id = String(md5 || "").trim();
    if (!id) throw new WevoraConfigError("getMedia 需要图片 md5");
    const response = await this.#raw(`/api/v1/media/${encodeURIComponent(id)}`, {
      variant: params.variant,
      talker: params.talker,
    }, { accept: "image/*, application/octet-stream;q=0.5" });
    return this.#binary(response, "image/jpeg");
  }

  /** GET /api/v1/media/{talker}/files/{filename} — return a locally cached attachment. */
  async getFile(talker: string, fileName: string, params: FileDownloadParams = {}): Promise<MediaResult> {
    if (!talker || !fileName) throw new WevoraConfigError("getFile 需要 talker 和 fileName");
    const response = await this.#raw(
      `/api/v1/media/${encodeURIComponent(talker)}/files/${encodeURIComponent(fileName)}`,
      {
        fileSize: params.fileSize,
        download: params.download === true ? true : undefined,
      },
      { accept: "*/*" },
    );
    return this.#binary(response);
  }

  /**
   * GET /api/v1/export (Pro: pro.export).
   * format=json returns a parsed object; format=md returns Markdown text.
   */
  async exportConversation(params: ExportParams & { format: "md" | "markdown" }): Promise<ExportTextResult>;
  async exportConversation(params: ExportParams & { format?: "json" }): Promise<ExportJsonResponse>;
  async exportConversation(params: ExportParams): Promise<ExportJsonResponse | ExportTextResult>;
  async exportConversation(params: ExportParams): Promise<ExportJsonResponse | ExportTextResult> {
    if (!params?.wxid) throw new WevoraConfigError("exportConversation 需要 wxid");
    const isMd = params.format === "md" || params.format === "markdown";
    const response = await this.#raw("/api/v1/export", {
      wxid: params.wxid,
      format: isMd ? "md" : "json",
      limit: params.limit,
      start: params.start,
      end: params.end,
    }, { accept: isMd ? "text/markdown, text/plain;q=0.5" : "application/json" });
    if (!isMd) return this.#parseJson<ExportJsonResponse>(response);
    if (!response.ok) return this.#parseJson<ExportJsonResponse>(response);
    return {
      format: "markdown",
      contentType: response.headers.get("content-type") ?? "text/markdown; charset=utf-8",
      text: await response.text(),
    };
  }

  /** GET /api/v1/stats (Pro: pro.batch). */
  async getStats(params: StatsParams = {}): Promise<StatsResponse> {
    return this.#getJson<StatsResponse>("/api/v1/stats", {
      wxid: params.wxid,
      sessions: params.sessions,
      limit: params.limit,
      start: params.start,
      end: params.end,
    });
  }

  /** GET /api/v1/sns (Pro: pro.sns). */
  async getSnsTimeline(params: SnsParams = {}): Promise<SnsListResponse> {
    return this.#getJson<SnsListResponse>("/api/v1/sns", {
      limit: params.limit,
      offset: params.offset,
      username: params.username ?? params.wxid,
      keyword: params.keyword ?? params.search,
      since: params.since,
      until: params.until,
    });
  }

  /** GET /api/v1/sns/stats (Pro: pro.sns). */
  async getSnsStats(): Promise<SnsStatsResponse> {
    return this.#getJson<SnsStatsResponse>("/api/v1/sns/stats");
  }

  /**
   * GET /api/v1/push/messages — consume SSE events as an async iterator.
   * Free tier receives base messages only; Pro content arrives already gated
   * by the server. The stream ends when the signal aborts or the server closes.
   */
  async *streamMessages(params: PushParams = {}): AsyncGenerator<PushEvent, void, void> {
    const response = await this.#raw("/api/v1/push/messages", undefined, {
      auth: true,
      accept: "text/event-stream",
      signal: params.signal,
    });
    if (!response.ok) {
      let body: unknown;
      const text = await response.text();
      try { body = text ? JSON.parse(text) : undefined; } catch { /* not JSON */ }
      throw this.#apiError(response.status, body, text);
    }
    if (!response.body) throw new WevoraNetworkError("SSE 响应没有 body", "INVALID_RESPONSE");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const parseFrame = (raw: string): PushEvent | undefined => {
      let event = "message";
      const dataLines: string[] = [];
      for (const line of raw.split(/\r?\n/)) {
        if (!line || line.startsWith(":")) continue;
        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "event") event = value || "message";
        if (field === "data") dataLines.push(value);
      }
      if (!dataLines.length) return undefined;
      const text = dataLines.join("\n");
      let data: unknown = text;
      try { data = JSON.parse(text); } catch { /* keep raw text */ }
      return { event, data };
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          const tail = parseFrame(buffer);
          if (tail) yield tail;
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        let match = /\r?\n\r?\n/.exec(buffer);
        while (match) {
          const raw = buffer.slice(0, match.index);
          buffer = buffer.slice(match.index + match[0].length);
          const event = parseFrame(raw);
          if (event) yield event;
          match = /\r?\n\r?\n/.exec(buffer);
        }
      }
    } finally {
      try { await reader.cancel(); } catch { /* stream may already be closed */ }
    }
  }

  /**
   * Escape hatch for a new authenticated GET endpoint under /api/v1/.
   * Prefer typed methods when one exists.
   */
  async get<T = unknown>(path: string, query?: QueryParams): Promise<T> {
    if (!path.startsWith("/api/v1/") || path.includes("..")) {
      throw new WevoraConfigError("get() 只接受 /api/v1/ 下的只读 GET 路径");
    }
    return this.#getJson<T>(path, query);
  }
}
