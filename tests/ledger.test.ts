import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { db } from "../lib/db";
import { topMembers } from "../lib/rankings";
import { community } from "../lib/community";
import { createSubmission, settle } from "../lib/submissions";

test("concurrent submissions and settlement have exactly one financial effect", { skip: process.env.RUN_DB_TESTS !== "1" }, async t => {
  const id = randomUUID();
  const member = await db.member.create({ data: { projectKey: community.projects[0].key, login: id, displayName: "Example", platform: "kuaishou", authorId: id, passwordHash: "disabled" } });
  t.after(async () => {
    const videos = { video: { memberId: member.id } };
    await db.$transaction([db.audit.deleteMany({ where: videos }), db.ledger.deleteMany({ where: { memberId: member.id } }),
      db.video.deleteMany({ where: { memberId: member.id } }), db.member.delete({ where: { id: member.id } })]);
    await db.$disconnect();
  });
  const key = randomUUID();
  const link = { platform: "kuaishou" as const, photoId: id };
  const [a, b] = await Promise.all([createSubmission(member, link, key), createSubmission(member, link, key)]);
  assert.equal(a.id, b.id);
  await assert.rejects(createSubmission(member, { ...link, photoId: "other" }, key));
  await assert.rejects(createSubmission(member, link, randomUUID()));
  const evidence = { ...link, likes: 1000, authorId: id.toUpperCase(), publishedAt: new Date().toISOString() };
  await settle(a.id, { ...evidence, authorId: "different" });
  assert.equal((await db.video.findUniqueOrThrow({ where: { id: a.id } })).status, "REJECTED");
  const retry = await createSubmission(member, link, randomUUID());
  // Model a previously captured rule that differs from the current site configuration.
  const historic = { version: "likes-v1", rule: { minimumLikes: 1, fixedTierMaxLikes: 2000, fixedTierPoints: 7,
    likesDivisor: 2, maximumPoints: 10, submissionWindowDays: 1 } };
  await db.video.update({ where: { id: retry.id }, data: { snapshot: historic } });
  await Promise.all([settle(retry.id, evidence), settle(retry.id, evidence)]);
  const entry = await db.ledger.findUniqueOrThrow({ where: { videoId: retry.id } });
  assert.equal(entry.amount, 7);
  assert.equal(entry.amount, (await db.member.findUniqueOrThrow({ where: { id: member.id } })).balance);
  assert.equal(await db.audit.count({ where: { videoId: retry.id } }), 1);
  assert.equal((await topMembers("other-" + id)).some(row => row.id === member.id), false);
  await assert.rejects(createSubmission(member, link, randomUUID()));
});
