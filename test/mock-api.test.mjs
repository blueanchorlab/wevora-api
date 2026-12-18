import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startMockServer } from "../packages/mock-api/src/server.mjs";
import { DEMO_TOKEN, IMAGE_MD5, DEMO_FILE_NAME, DEMO_FILE_SIZE } from "../packages/mock-api/src/data.mjs";

let pro;
let free;

before(async () => {
  pro = await startMockServer({ port: 0 });
  free = await startMockServer({ port: 0, tier: "free" });
});
after(async () => {
  await Promise.all([pro.close(), free.close()]);
});

async function call(server, path, { token = server.token, headers = {}, method = "GET" } = {}) {
  const response = await fetch(`${server.url}${path}`, {
    method,
    headers: { ...(token === null ? {} : { Authorization: `Bearer ${token}` }), ...headers },
  });
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : await response.text();
  return { response, body, status: response.status, contentType };
}

test("health is public; all data routes require a bearer token", async () => {
  const health = await call(pro, "/health", { token: null });
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.body.db.connected, true);
  assert.match(health.body.version, /^mock-/);

  const anon = await call(pro, "/api/v1/sessions", { token: null });
  assert.equal(anon.status, 401);
  assert.equal(anon.body.code, "INVALID_TOKEN");

  const wrong = await call(pro, "/api/v1/sessions", { token: "wrong-token" });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, "INVALID_TOKEN");

  // Query-string tokens are not accepted by the community mock, even though
  // older official builds tolerated them. New integrations use the header.
  const query = await call(pro, `/api/v1/sessions?access_token=${encodeURIComponent(pro.token)}`, { token: null });
  assert.equal(query.status, 401);

  const method = await call(pro, "/api/v1/sessions", { method: "POST" });
  assert.equal(method.status, 405);

  const missing = await call(pro, "/api/v1/nope");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.code, "NOT_FOUND");
});

test("status and feature catalog reflect the selected mock tier", async () => {
  const status = await call(pro, "/api/v1/health");
  assert.equal(status.status, 200);
  assert.equal(status.body.data.plan.tier, "pro");
  assert.ok(status.body.data.plan.freeFeatures.includes("base.messages"));
  assert.ok(status.body.data.plan.proFeatures.includes("pro.sns"));
  assert.equal(status.body.data.db.connected, true);

  const proFeatures = await call(pro, "/api/v1/features");
  assert.equal(proFeatures.body.data.tier, "pro");
  assert.ok(proFeatures.body.data.pro.every((item) => item.unlocked === true));
  assert.ok(proFeatures.body.data.pro.some((item) => item.feature === "pro.export"));
  assert.equal(proFeatures.body.data.pro.some((item) => item.feature === "pro.favorites"), false);

  const freeFeatures = await call(free, "/api/v1/features");
  assert.equal(freeFeatures.body.data.tier, "free");
  assert.ok(freeFeatures.body.data.pro.every((item) => item.unlocked === false));
  assert.ok(freeFeatures.body.data.free.length >= 7);
  assert.equal(freeFeatures.body.data.media.imageDecryptReady, true);
});

test("sessions support pagination, keyword and type filtering", async () => {
  const all = await call(pro, "/api/v1/sessions?limit=2&offset=1");
  assert.equal(all.status, 200);
  assert.equal(all.body.success, true);
  assert.equal(all.body.total, 4);
  assert.equal(all.body.data.length, 2);
  assert.equal(all.body.limit, 2);
  assert.equal(all.body.offset, 1);

  const groups = await call(pro, "/api/v1/sessions?type=group");
  assert.deepEqual(groups.body.data.map((s) => s.wxid), ["demo_room_42@chatroom"]);
  const mixed = await call(pro, "/api/v1/sessions?type=group,person");
  assert.equal(mixed.body.total, 2);
  const keyword = await call(pro, `/api/v1/sessions?keyword=${encodeURIComponent("合成周刊")}`);
  assert.equal(keyword.body.data.length, 1);
  assert.equal(keyword.body.data[0].wxid, "gh_demo_weekly");
  const invalid = await call(pro, "/api/v1/sessions?limit=0");
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, "BAD_REQUEST");
});

test("messages: Pro exposes parsed content; Community gets explicit redaction", async () => {
  const proMessages = await call(pro, "/api/v1/messages?wxid=wxid_demo_alice&limit=10");
  assert.equal(proMessages.status, 200);
  assert.equal(proMessages.body.total, 4);
  assert.equal(proMessages.body.data.length, 4);
  assert.equal(proMessages.body.hasMore, false);
  assert.ok(proMessages.body.data.some((m) => m.type === 1 && m.content.includes("火锅")));
  const image = proMessages.body.data.find((m) => m.type === 3);
  assert.equal(image.parsed.md5, IMAGE_MD5);
  assert.ok(image.media.mediaUrl.includes("/api/v1/media/"));
  assert.equal(proMessages.body.parsedCount, 2);

  const freeMessages = await call(free, "/api/v1/messages?wxid=wxid_demo_alice&limit=10");
  assert.equal(freeMessages.status, 200);
  assert.equal(freeMessages.body.data.length, 4);
  const placeholder = freeMessages.body.data.find((m) => m.pro === true);
  assert.ok(placeholder);
  assert.equal(placeholder.content.includes("项目周会纪要"), false);
  assert.equal(placeholder.requiredFeature, "pro.forward");
  assert.equal(freeMessages.body.pro.lockedCount, 1);
  assert.deepEqual(freeMessages.body.pro.lockedKinds, ["pro.forward"]);
  assert.ok(freeMessages.body.data.every((m) => m.parsed === undefined));
  assert.equal(freeMessages.body.parsedCount, undefined);

  const fileOnly = await call(pro, "/api/v1/messages?wxid=demo_room_42%40chatroom&kind=file&parsed=1");
  assert.equal(fileOnly.body.data.length, 1);
  assert.equal(fileOnly.body.data[0].parsed.kind, "file");
  assert.equal(fileOnly.body.data[0].media.kind, "file");
  assert.equal(fileOnly.body.data[0].media.filesUrl.includes("demo-report.csv"), true);

  const freeFile = await call(free, "/api/v1/messages?wxid=demo_room_42%40chatroom&kind=file");
  assert.equal(freeFile.body.data.length, 1);
  assert.equal(freeFile.body.data[0].pro, undefined);

  // Both bounds turn into UTC midnight in the official implementation, so an
  // inclusive same-day date range needs the following date as the upper bound.
  const dateRange = await call(pro, "/api/v1/messages?wxid=wxid_demo_alice&start=20261218&end=20261219");
  assert.equal(dateRange.body.data.length, 4);

  const delta = await call(pro, "/api/v1/messages?wxid=wxid_demo_alice&afterSeq=1797587800");
  assert.equal(delta.body.data.length, 1);
  assert.equal(delta.body.nextSeq, 1797587900);
  assert.equal(delta.body.hasMore, false);

  const missing = await call(pro, "/api/v1/messages");
  assert.equal(missing.status, 400);
  const badLimit = await call(pro, "/api/v1/messages?wxid=wxid_demo_alice&limit=1001");
  assert.equal(badLimit.status, 400);
});

test("search: single-session is free; global search requires Pro", async () => {
  const single = await call(free, `/api/v1/search?wxid=wxid_demo_alice&keyword=${encodeURIComponent("周会")}`);
  assert.equal(single.status, 200);
  assert.equal(single.body.scope, "session");
  assert.equal(single.body.count, 1);
  assert.equal(single.body.data[0].pro, true);
  assert.equal(single.body.data[0].content.includes("项目周会纪要"), false);

  const blocked = await call(free, `/api/v1/search?keyword=${encodeURIComponent("周会")}`);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, "PRO_REQUIRED");
  assert.equal(blocked.body.upgrade, true);
  assert.equal(blocked.body.featureName, "跨会话搜索");

  const global = await call(pro, `/api/v1/search?keyword=${encodeURIComponent("周会")}&limit=10&perSession=3`);
  assert.equal(global.status, 200);
  assert.ok(global.body.count >= 1);
  assert.equal(global.body.longMessageComplete, true);
  assert.ok(global.body.data.every((hit) => hit.wxid && typeof hit.content === "string"));

  const missing = await call(pro, "/api/v1/search?keyword=");
  assert.equal(missing.status, 400);
});

test("contacts and group members expose synthetic records", async () => {
  const contacts = await call(pro, "/api/v1/contacts?limit=2");
  assert.equal(contacts.status, 200);
  assert.equal(contacts.body.data.length, 2);
  assert.equal(contacts.body.success, true);
  const alice = await call(pro, `/api/v1/contacts?keyword=${encodeURIComponent("Alice")}`);
  assert.ok(alice.body.data.some((c) => c.username === "wxid_demo_alice"));
  const one = await call(pro, "/api/v1/contacts/wxid_demo_alice");
  assert.equal(one.body.data.username, "wxid_demo_alice");
  const none = await call(pro, "/api/v1/contacts/not_a_contact");
  assert.equal(none.body.data, null);

  const members = await call(pro, "/api/v1/group-members?wxid=demo_room_42%40chatroom");
  assert.equal(members.status, 200);
  assert.equal(members.body.count, 3);
  assert.equal(members.body.data.filter((m) => m.isOwner).length, 1);
  const empty = await call(pro, "/api/v1/group-members?wxid=unknown%40chatroom");
  assert.equal(empty.body.count, 0);
  const missing = await call(pro, "/api/v1/group-members");
  assert.equal(missing.status, 400);
});

test("profile, media and files are served locally without a subscription", async () => {
  const profile = await call(pro, "/api/v1/profile");
  assert.equal(profile.status, 200);
  assert.equal(profile.body.data.wxid, "wxid_demo_self");
  assert.ok(profile.body.data.avatar.startsWith("data:image/png;base64,"));
  assert.equal(profile.body.data.wechat.found, true);
  const noAvatar = await call(pro, "/api/v1/profile?avatar=0");
  assert.equal(noAvatar.body.data.avatar, undefined);

  const image = await fetch(`${pro.url}/api/v1/media/${IMAGE_MD5}?variant=original`, {
    headers: { Authorization: `Bearer ${pro.token}` },
  });
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/png");
  assert.equal(image.headers.get("x-media-variant"), "original");
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(bytes.byteLength > 100);
  const missingImage = await call(pro, "/api/v1/media/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  assert.equal(missingImage.status, 404);
  assert.equal(missingImage.body.code, "NOT_FOUND");
  const invalidImage = await call(pro, "/api/v1/media/not-hex");
  assert.equal(invalidImage.status, 400);

  const file = await fetch(`${pro.url}/api/v1/media/demo_room_42%40chatroom/files/${encodeURIComponent(DEMO_FILE_NAME)}?fileSize=${DEMO_FILE_SIZE}&download=1`, {
    headers: { Authorization: `Bearer ${pro.token}` },
  });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "text/csv; charset=utf-8");
  assert.ok(file.headers.get("content-disposition").includes("attachment"));
  assert.ok((await file.text()).includes("合成条目 A"));
  const missingFile = await call(pro, "/api/v1/media/demo_room_42%40chatroom/files/nope.csv");
  assert.equal(missingFile.status, 404);
});

test("Pro endpoints return structured PRO_REQUIRED for Community users", async () => {
  const paths = [
    "/api/v1/sns",
    "/api/v1/sns/stats",
    "/api/v1/export?wxid=wxid_demo_alice",
    "/api/v1/stats",
    `/api/v1/search?keyword=${encodeURIComponent("周会")}`,
  ];
  for (const path of paths) {
    const result = await call(free, path);
    assert.equal(result.status, 403, path);
    assert.equal(result.body.code, "PRO_REQUIRED", path);
    assert.equal(result.body.upgrade, true, path);
    assert.ok(result.body.featureName, path);
  }
});

test("Pro export, statistics and Moments return complete synthetic responses", async () => {
  const exported = await call(pro, "/api/v1/export?wxid=wxid_demo_alice&format=json&limit=10");
  assert.equal(exported.status, 200);
  assert.equal(exported.body.count, 4);
  assert.equal(exported.body.data.length, 4);
  assert.equal(exported.body.data[0].createTimeText.startsWith("2026-12-18"), true);
  assert.ok(exported.body.data.some((m) => m.parsed?.kind === "image"));
  const exportedMarkdown = await fetch(`${pro.url}/api/v1/export?wxid=wxid_demo_alice&format=md`, {
    headers: { Authorization: `Bearer ${pro.token}` },
  });
  assert.equal(exportedMarkdown.status, 200);
  assert.match(exportedMarkdown.headers.get("content-type"), /text\/markdown/);
  assert.match(await exportedMarkdown.text(), /^# 会话记录：/);

  const stats = await call(pro, "/api/v1/stats?wxid=wxid_demo_alice&limit=100");
  assert.equal(stats.status, 200);
  assert.equal(stats.body.scope, "session");
  assert.equal(stats.body.sampling.full, true);
  assert.equal(stats.body.messages.total, 4);
  assert.equal(stats.body.messages.byType.text, 2);
  const globalStats = await call(pro, "/api/v1/stats?sessions=2&limit=100");
  assert.equal(globalStats.body.scope, "account");
  assert.equal(globalStats.body.sampling.sessionsScanned, 2);
  assert.equal(globalStats.body.sampling.full, false);

  const sns = await call(pro, "/api/v1/sns?limit=2&offset=1");
  assert.equal(sns.status, 200);
  assert.equal(sns.body.data.length, 2);
  assert.ok(sns.body.total >= 3);
  const filtered = await call(pro, `/api/v1/sns?keyword=${encodeURIComponent("爬山")}`);
  assert.equal(filtered.body.data.length, 1);
  const snsStats = await call(pro, "/api/v1/sns/stats");
  assert.equal(snsStats.status, 200);
  assert.equal(snsStats.body.data.total, 3);
  assert.equal(snsStats.body.data.withMedia, 1);
  assert.equal(snsStats.body.data.withLink, 1);
});

test("mock defaults are explicitly non-production demo values", () => {
  assert.equal(DEMO_TOKEN, "wevora_demo_token");
  assert.equal(pro.token, DEMO_TOKEN);
  assert.equal(free.tier, "free");
  assert.notEqual(pro.url, free.url);
});
