import assert from "node:assert/strict";
import test from "node:test";
import { community, communitySchema } from "../lib/community";
import guild from "../config/examples/guild.json";
import mcn from "../config/examples/mcn.json";
import { calculateVideoPoints, eligibilityError, ruleSchema } from "../lib/rules";
import { normalizeAuthor, parseLink } from "../lib/video";
import { readEvidence } from "../lib/source";

const rule = { minimumLikes: 10, fixedTierMaxLikes: 100, fixedTierPoints: 9, likesDivisor: 10, maximumPoints: 99, submissionWindowDays: 3 };
test("thresholds, integer rounding, cap and submission window", () => {
  assert.deepEqual([9, 10, 100, 129, 9999, 20.3].map(n => calculateVideoPoints(n, rule)), [0, 9, 9, 12, 99, 0]);
  const day = 86_400_000;
  assert.equal(eligibilityError(20, new Date(0), new Date(3 * day), rule), null);
  assert.ok(eligibilityError(20, new Date(0), new Date(3 * day + 1), rule));
  assert.ok(!ruleSchema.safeParse({ ...rule, likesDivisor: 0 }).success);
  assert.ok(!ruleSchema.safeParse({ ...rule, fixedTierPoints: 100 }).success);
  assert.ok(!ruleSchema.safeParse({ ...rule, likesDivisor: 200 }).success);
  assert.ok(community.name);
});
test("guild projects inherit the site rule and agency projects can override it", () => {
  for (const config of [guild, mcn]) assert.ok(communitySchema.safeParse(config).success);
  const project = communitySchema.parse(mcn).projects.find(p => p.key === "food");
  assert.equal(project?.rule?.submissionWindowDays, 21);
  assert.equal(communitySchema.parse(guild).projects[1].rule, undefined);
  assert.ok(!communitySchema.safeParse({ ...guild, projects: [guild.projects[0], guild.projects[0]] }).success);
});

test("canonical links and stable platform identity", () => {
  assert.deepEqual(parseLink("作品 https://www.kuaishou.com/short-video/Example?share=1"), { platform: "kuaishou", photoId: "Example" });
  assert.deepEqual(parseLink("https://www.douyin.com/video/101"), { platform: "douyin", photoId: "101" });
  assert.throws(() => parseLink("https://www.douyin.com.invalid/video/1"));
  assert.throws(() => parseLink("https://v.douyin.com/share"));
  assert.equal(normalizeAuthor("kuaishou", " Test_ID "), "test_id");
  assert.equal(normalizeAuthor("douyin", "Test_ID"), "Test_ID");
});
test("HTTP provider binds evidence to the requested work and retries upstream outages", async t => {
  const old = { mode: process.env.VIDEO_SOURCE, url: process.env.VIDEO_PROVIDER_URL };
  process.env.VIDEO_SOURCE = "http"; process.env.VIDEO_PROVIDER_URL = "https://provider.example/works";
  t.after(() => {
    for (const [k,v] of [["VIDEO_SOURCE",old.mode],["VIDEO_PROVIDER_URL",old.url]] as const) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });
  const key = { platform: "kuaishou" as const, photoId: "test" };
  const payload = { ...key, likes: 50, authorId: "editor", publishedAt: new Date().toISOString() };
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json(payload));
  assert.deepEqual(await readEvidence(key, new Date()), payload);
  fetchMock.mock.mockImplementation(async () => Response.json({ ...payload, photoId: "other" }));
  await assert.rejects(readEvidence(key, new Date()));
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(readEvidence(key, new Date()));
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 404 }));
  assert.equal(await readEvidence(key, new Date()), null);
});
