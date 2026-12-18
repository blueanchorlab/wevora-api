import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  WevoraApiError,
  WevoraClient,
  WevoraConfigError,
  WevoraNetworkError,
} from "../packages/sdk-ts/dist/index.js";
import { startMockServer } from "../packages/mock-api/src/server.mjs";
import { DEMO_FILE_NAME, IMAGE_MD5 } from "../packages/mock-api/src/data.mjs";

let proServer;
let freeServer;
let pro;
let free;

before(async () => {
  proServer = await startMockServer({ port: 0 });
  freeServer = await startMockServer({ port: 0, tier: "free" });
  pro = new WevoraClient({ baseUrl: proServer.url, token: proServer.token, timeoutMs: 5000 });
  free = new WevoraClient({ baseUrl: freeServer.url, token: freeServer.token, timeoutMs: 5000 });
});
after(async () => {
  await Promise.all([proServer.close(), freeServer.close()]);
});

test("client rejects non-loopback or invalid configuration before sending a token", () => {
  assert.throws(() => new WevoraClient({ baseUrl: "https://example.com:5033", token: "secret" }), (error) => {
    assert.ok(error instanceof WevoraConfigError);
    assert.equal(error.message.includes("secret"), false);
    return true;
  });
  assert.throws(() => new WevoraClient({ baseUrl: "ftp://127.0.0.1:5033" }), WevoraConfigError);
  assert.throws(() => new WevoraClient({ baseUrl: "not a url" }), WevoraConfigError);
  assert.throws(() => new WevoraClient({ timeoutMs: 0 }), WevoraConfigError);
  const normalized = new WevoraClient({ baseUrl: `${proServer.url}/api/v1/`, token: "x" });
  assert.equal(normalized.baseUrl, proServer.url);
});

test("health is tokenless; typed authenticated calls work and wrong tokens are safe errors", async () => {
  const tokenless = new WevoraClient({ baseUrl: proServer.url });
  assert.equal((await tokenless.health()).db.connected, true);
  await assert.rejects(() => tokenless.getStatus(), WevoraConfigError);

  const status = await pro.getStatus();
  assert.equal(status.data.plan.tier, "pro");
  assert.equal(status.data.api.port, proServer.port);
  assert.ok((await pro.listSessions({ limit: 3 })).data.length === 3);
  assert.equal((await pro.getFeatures()).data.tier, "pro");

  const wrong = new WevoraClient({ baseUrl: proServer.url, token: "definitely-wrong" });
  await assert.rejects(() => wrong.listSessions(), (error) => {
    assert.ok(error instanceof WevoraApiError);
    assert.equal(error.status, 401);
    assert.equal(error.code, "INVALID_TOKEN");
    assert.equal(error.isUpgradeRequired, false);
    assert.equal(error.message.includes("definitely-wrong"), false);
    return true;
  });
});

test("sessions, messages, search, contacts and groups use typed client methods", async () => {
  const sessions = await pro.listSessions({ limit: 2, type: ["group", "person"], keyword: "" });
  assert.equal(sessions.total, 2);
  assert.equal(sessions.data.length, 2);
  assert.equal((await pro.getMessages({ wxid: "missing_wxid", limit: 5 })).data.length, 0);

  const messagePage = await pro.getMessages({ wxid: "wxid_demo_alice", limit: 2, offset: 1, parsed: true });
  assert.equal(messagePage.limit, 2);
  assert.equal(messagePage.offset, 1);
  assert.equal(messagePage.data.length, 2);
  assert.equal(messagePage.hasMore, true);
  assert.equal(messagePage.total, 4);
  assert.equal(messagePage.parsedCount, 1);

  const noParsed = await pro.getMessages({ wxid: "wxid_demo_alice", parsed: false });
  assert.ok(noParsed.data.every((message) => message.parsed === undefined));

  const freePage = await free.getMessages({ wxid: "wxid_demo_alice", limit: 10 });
  assert.equal(freePage.pro.lockedCount, 1);
  assert.ok(freePage.data.some((message) => message.pro === true && message.requiredFeature === "pro.forward"));
  assert.ok(freePage.data.every((message) => message.parsed === undefined));

  const messagesByKind = await pro.getMessages({ wxid: "demo_room_42@chatroom", kind: ["file"], limit: 10 });
  assert.equal(messagesByKind.data.length, 1);
  assert.equal(messagesByKind.data[0].media.kind, "file");
  assert.ok(messagesByKind.data[0].media.filesUrl.includes("/api/v1/media/"));

  const localSearch = await pro.searchMessages({ wxid: "wxid_demo_alice", keyword: "周会" });
  assert.equal(localSearch.scope, "session");
  assert.equal(localSearch.count, 1);
  assert.equal(localSearch.data[0].parsed.kind, "forward");
  const globalSearch = await pro.searchMessages({ q: "周会", limit: 10, perSession: 3 });
  assert.equal("scannedSessions" in globalSearch, true);
  assert.ok(globalSearch.count >= 1);
  await assert.rejects(() => free.searchMessages({ keyword: "周会" }), (error) => {
    assert.ok(error instanceof WevoraApiError);
    assert.equal(error.code, "PRO_REQUIRED");
    assert.equal(error.isUpgradeRequired, true);
    assert.equal(error.featureName, "跨会话搜索");
    return true;
  });

  const contacts = await pro.listContacts({ keyword: "Alice", limit: 20 });
  assert.ok(contacts.data.some((contact) => contact.username === "wxid_demo_alice"));
  const contact = await pro.getContact("wxid_demo_alice");
  assert.equal(contact.data.name, "演示联系人 Alice");
  const none = await pro.getContact("nobody");
  assert.equal(none.data, null);
  const members = await pro.getGroupMembers("demo_room_42@chatroom");
  assert.equal(members.count, 3);
  await assert.rejects(() => pro.getGroupMembers(""), WevoraConfigError);
});

test("profile, binary media, files, export, stats and Moments match the contract", async () => {
  const profile = await pro.getProfile();
  assert.equal(profile.data.wxid, "wxid_demo_self");
  assert.ok(profile.data.avatar?.startsWith("data:image/png;base64,"));
  const noAvatar = await pro.getProfile({ avatar: false });
  assert.equal(noAvatar.data.avatar, undefined);

  const media = await pro.getMedia(IMAGE_MD5, { variant: "original", talker: "wxid_demo_alice" });
  assert.equal(media.contentType, "image/png");
  assert.deepEqual([...media.bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(media.headers["x-media-variant"], "original");
  assert.equal(media.byteLength, media.bytes.byteLength);
  assert.equal((await free.getMedia(IMAGE_MD5)).contentType, "image/png");
  await assert.rejects(() => pro.getMedia("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"), (error) => error instanceof WevoraApiError && error.status === 404);

  const file = await pro.getFile("demo_room_42@chatroom", DEMO_FILE_NAME, { download: true });
  assert.equal(file.contentType, "text/csv; charset=utf-8");
  assert.match(Buffer.from(file.bytes).toString("utf8"), /合成条目 A/);

  const exported = await pro.exportConversation({ wxid: "wxid_demo_alice", format: "json", limit: 10 });
  assert.equal(exported.count, 4);
  assert.equal(exported.data.length, 4);
  assert.equal(typeof exported.session?.summary, "string");
  const markdown = await pro.exportConversation({ wxid: "wxid_demo_alice", format: "md" });
  assert.equal(markdown.format, "markdown");
  assert.match(markdown.text, /^# 会话记录：/);
  await assert.rejects(() => free.exportConversation({ wxid: "wxid_demo_alice" }), (error) => error instanceof WevoraApiError && error.code === "PRO_REQUIRED");

  const stats = await pro.getStats({ wxid: "wxid_demo_alice" });
  assert.equal(stats.scope, "session");
  assert.equal(stats.messages.total, 4);
  assert.equal(stats.sampling.full, true);
  assert.equal((await pro.getStats({ sessions: 2 })).scope, "account");

  const moments = await pro.getSnsTimeline({ limit: 2 });
  assert.equal(moments.data.length, 2);
  assert.ok(moments.total >= 3);
  const momentsStats = await pro.getSnsStats();
  assert.equal(momentsStats.data.total, 3);
  await assert.rejects(() => free.getSnsTimeline(), WevoraApiError);
  await assert.rejects(() => free.getStats(), (error) => error.code === "PRO_REQUIRED");
});

test("low-level get() is allow-listed and network failures produce typed errors", async () => {
  const raw = await pro.get("/api/v1/sessions", { limit: 1 });
  assert.equal(raw.data.length, 1);
  await assert.rejects(() => pro.get("/health"), WevoraConfigError);
  await assert.rejects(() => pro.get("/api/v1/../secret"), WevoraConfigError);

  const offline = new WevoraClient({ baseUrl: "http://127.0.0.1:1", token: "x", timeoutMs: 1500 });
  await assert.rejects(() => offline.getStatus(), (error) => {
    assert.ok(error instanceof WevoraNetworkError);
    assert.ok(["NETWORK_ERROR", "TIMEOUT"].includes(error.code));
    assert.equal(error.message.includes("WEVORA_API_TOKEN"), false);
    return true;
  });
});

test("streamMessages yields typed SSE events and can be cancelled safely", async () => {
  const controller = new AbortController();
  const events = [];
  for await (const event of pro.streamMessages({ signal: controller.signal })) {
    events.push(event);
    controller.abort();
    break;
  }
  assert.equal(events.length, 1);
  assert.equal(events[0].event, "messages");
  assert.equal(events[0].data.wxid, "wxid_demo_alice");
  assert.equal(events[0].data.messages[0].localId, 199);
});
