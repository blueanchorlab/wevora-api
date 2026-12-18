/**
 * Public response shapes for WeVora API v1.
 *
 * The [OpenAPI contract](../../../spec/openapi.yaml) is the source of truth.
 * Response objects may gain fields over time, so most interfaces allow
 * additional properties for forward compatibility.
 */

export type ApiTier = "free" | "pro";

/* -------------------------------------------------------------- health --- */

export interface HealthDb {
  connected: boolean;
  dirIncomplete?: boolean;
  dirWarning?: string;
  [key: string]: unknown;
}

/** GET /health. This endpoint requires no token. */
export interface HealthResponse {
  success: true;
  status: string;
  version: string;
  uptime: number;
  db: HealthDb;
  [key: string]: unknown;
}

export interface PlanStatus {
  tier: ApiTier;
  licState?: string;
  freeFeatures: string[];
  proFeatures?: string[];
  lockedFeatures?: string[];
  note?: string;
  [key: string]: unknown;
}

/** GET /api/v1/health. */
export interface ApiStatusResponse {
  success: true;
  data: {
    version: string;
    uptime: number;
    api: { host: string; port: number; [key: string]: unknown };
    license: Record<string, unknown> | null;
    plan: PlanStatus;
    db: {
      connected: boolean;
      account?: string;
      sessions?: number;
      status?: unknown;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/* ------------------------------------------------------------ features --- */

export interface FeatureInfo {
  feature: string;
  name: string;
  desc: string;
  [key: string]: unknown;
}

export interface ProFeatureInfo extends FeatureInfo {
  unlocked: boolean;
}

/** GET /api/v1/features. */
export interface FeaturesResponse {
  success: true;
  data: {
    tier: ApiTier;
    licensed: boolean;
    media: { imageDecryptReady: boolean; note: string; [key: string]: unknown };
    free: FeatureInfo[];
    pro: ProFeatureInfo[];
    note: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/* ------------------------------------------------------------ sessions --- */

export interface Session {
  wxid: string;
  username?: string;
  type?: number | string | null;
  isGroup: boolean;
  lastTimestamp: number;
  sortTimestamp?: number;
  summary: string;
  unread?: number;
  [key: string]: unknown;
}

export interface SessionListParams {
  limit?: number;
  offset?: number;
  keyword?: string;
  /** Comma-separated or array of official / group / person / filehelper / other. */
  type?: string | string[];
}

export interface SessionListResponse {
  success: true;
  total: number;
  limit: number;
  offset: number;
  data: Session[];
  [key: string]: unknown;
}

/* ------------------------------------------------------------ messages --- */

export interface ParsedMessage {
  kind?: string;
  title?: string;
  desc?: string;
  text?: string;
  url?: string;
  md5?: string;
  fileName?: string;
  fileSize?: number;
  [key: string]: unknown;
}

export interface Message {
  localId?: number | string | null;
  serverId?: number | string | null;
  createTime: number;
  type?: number | null;
  content: string;
  sender?: string;
  isSend?: boolean;
  table?: string | null;
  parsed?: ParsedMessage;
  media?: Record<string, unknown>;
  /** Present only on redacted Pro-content placeholders for Community users. */
  pro?: boolean;
  requiredFeature?: string;
  featureName?: string;
  [key: string]: unknown;
}

export interface MessageListParams {
  wxid: string;
  limit?: number;
  offset?: number;
  /** Unix seconds or YYYYMMDD (both accepted by WeVora API). */
  start?: number;
  end?: number;
  type?: number;
  kind?: string | string[];
  afterSeq?: number;
  search?: string;
  /** Pro only: attach structured `parsed` fields. */
  parsed?: boolean;
}

export interface MessageProNotice {
  lockedCount: number;
  lockedKinds: string[];
  upgrade: string;
  [key: string]: unknown;
}

export interface MessageListResponse {
  success: true;
  wxid: string;
  total: number | null;
  limit: number;
  offset: number;
  hasMore?: boolean;
  searchMode?: string;
  searchTruncated?: boolean;
  pro?: MessageProNotice;
  parsedCount?: number;
  nextSeq?: number | null;
  data: Message[];
  [key: string]: unknown;
}

/* -------------------------------------------------------------- search --- */

export interface SessionSearchParams {
  wxid: string;
  keyword?: string;
  q?: string;
  limit?: number;
  offset?: number;
  since?: number;
  until?: number;
}

export interface GlobalSearchParams {
  wxid?: undefined;
  keyword?: string;
  q?: string;
  limit?: number;
  perSession?: number;
  since?: number;
  until?: number;
  maxSessions?: number;
  dllBudget?: number;
}

/**
 * Arguments accepted by searchMessages(). Supplying wxid selects the
 * single-conversation search (Community); omitting it selects global search
 * (Pro). Fields only used by one mode are ignored by the API in the other.
 */
export interface SearchParams {
  wxid?: string;
  keyword?: string;
  q?: string;
  limit?: number;
  offset?: number;
  perSession?: number;
  since?: number;
  until?: number;
  maxSessions?: number;
  dllBudget?: number;
}

export interface SessionSearchResponse {
  success: true;
  scope: "session";
  wxid: string;
  keyword: string;
  count: number;
  total: number | null;
  searchMode: string;
  data: Message[];
  [key: string]: unknown;
}

export interface GlobalSearchHit {
  wxid: string;
  sessionName?: string;
  isGroup?: boolean;
  localId?: number | string | null;
  serverId?: number | string | null;
  createTime: number;
  type?: number;
  content: string;
  sender?: string;
  matchedByDecompress?: boolean;
  [key: string]: unknown;
}

export interface GlobalSearchResponse {
  success: true;
  keyword: string;
  count: number;
  scannedSessions: number;
  truncated: boolean;
  longMessageBudget: number;
  longMessageComplete: boolean;
  note?: string;
  data: GlobalSearchHit[];
  [key: string]: unknown;
}

export type SearchResponse = SessionSearchResponse | GlobalSearchResponse;

/* ---------------------------------------------------- contacts / groups --- */

export interface Contact {
  username: string;
  name: string;
  nickname?: string;
  remark?: string;
  alias?: string;
  type?: number;
  isGroup?: boolean;
  isOfficial?: boolean;
  [key: string]: unknown;
}

export interface ContactListParams {
  limit?: number;
  offset?: number;
  keyword?: string;
}

export interface ContactListResponse {
  success: true;
  limit: number;
  offset: number;
  data: Contact[];
  [key: string]: unknown;
}

export interface ContactResponse {
  success: true;
  data: Contact | null;
  [key: string]: unknown;
}

export interface GroupMember {
  username: string;
  name: string;
  nickname?: string;
  isOwner?: boolean;
  [key: string]: unknown;
}

export interface GroupMembersResponse {
  success: true;
  wxid: string;
  count: number;
  data: GroupMember[];
  [key: string]: unknown;
}

/* -------------------------------------------------------------- profile --- */

export interface ProfileParams {
  /** Set false to avoid the large base64 avatar data URL. */
  avatar?: boolean;
}

export interface WeChatCompatibility {
  found: boolean;
  version: string;
  compat: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface Profile {
  wxid: string;
  account?: string;
  nickname?: string;
  alias?: string;
  remark?: string;
  displayName?: string;
  avatar?: string;
  avatarUrl?: string;
  source?: string;
  wechat?: WeChatCompatibility;
  [key: string]: unknown;
}

export interface ProfileResponse {
  success: true;
  data: Profile;
  [key: string]: unknown;
}

/* ---------------------------------------------------------------- media --- */

export interface MediaParams {
  variant?: "auto" | "original" | "thumb";
  talker?: string;
}

export interface FileDownloadParams {
  fileSize?: number;
  download?: boolean;
}

/** Binary result. `bytes` is original data; it is never written to disk by the SDK. */
export interface MediaResult {
  bytes: Uint8Array;
  byteLength: number;
  contentType: string;
  headers: Record<string, string>;
}

/* ------------------------------------------------------- export / stats --- */

export interface ExportParams {
  wxid: string;
  format?: "json" | "md" | "markdown";
  limit?: number;
  start?: number;
  end?: number;
}

export interface ExportJsonResponse {
  success: true;
  session?: {
    wxid: string;
    summary?: string;
    lastTimestamp?: number;
    isGroup?: boolean;
    [key: string]: unknown;
  };
  count: number;
  truncated?: boolean;
  limitNote?: string;
  data: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ExportTextResult {
  format: "markdown";
  contentType: string;
  text: string;
}

export interface StatsParams {
  wxid?: string;
  sessions?: number;
  limit?: number;
  start?: number;
  end?: number;
}

/** GET /api/v1/stats. The nested aggregates are documented in the OpenAPI spec. */
export interface StatsResponse {
  success: true;
  scope: "session" | "account";
  wxid?: string;
  sampling?: Record<string, unknown>;
  messages?: Record<string, unknown>;
  sessions?: Record<string, unknown>;
  generatedAt?: number;
  requestedRange?: Record<string, unknown>;
  [key: string]: unknown;
}

/* ---------------------------------------------------------------- sns --- */

export interface SnsParams {
  limit?: number;
  offset?: number;
  username?: string;
  wxid?: string;
  keyword?: string;
  search?: string;
  since?: number;
  until?: number;
}

export interface SnsPost {
  tid?: string;
  snsId?: string;
  username?: string;
  nickname?: string;
  createTime?: number;
  text?: string;
  content?: string;
  private?: boolean;
  isTop?: boolean;
  location?: unknown;
  media?: unknown[];
  mediaCount?: number;
  link?: unknown;
  [key: string]: unknown;
}

export interface SnsListResponse {
  success: true;
  total: number | null;
  limit: number;
  offset: number;
  data: SnsPost[];
  [key: string]: unknown;
}

export interface SnsStatsResponse {
  success: true;
  data: {
    total: number;
    users: number;
    firstTime: number;
    lastTime: number;
    withMedia: number;
    withLink: number;
    byUser: Array<{ username: string; count: number }>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/* --------------------------------------------------------- push / SSE --- */

export interface PushEvent {
  event: string;
  data: unknown;
}

export interface PushParams {
  signal?: AbortSignal;
}
