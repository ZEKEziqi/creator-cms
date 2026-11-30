import "dotenv/config";
import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { z } from "zod";
import { db } from "../lib/db";
import { platformSchema, normalizeAuthor } from "../lib/video";
import { sourceMode } from "../lib/source";
import { community, projectConfig } from "../lib/community";

async function main() {
  const demo = process.argv.includes("--demo");
  if (demo && sourceMode() !== "demo") throw new Error("演示账号需要演示数据源");
  const password = process.env.MEMBER_PASSWORD || randomBytes(16).toString("base64url");
  const input = z.object({
    login: z.string().regex(/^[a-z0-9_-]{2,64}$/), displayName: z.string().trim().min(1).max(48),
    platform: platformSchema, authorId: z.string().trim().min(1).max(128), password: z.string().min(12).max(128),
  }).parse({ login: demo ? "demo-editor" : process.env.MEMBER_LOGIN?.trim().toLowerCase(),
    displayName: demo ? "示例创作者" : process.env.MEMBER_NAME,
    platform: demo ? "demo" : process.env.MEMBER_PLATFORM, authorId: demo ? "demo-editor" : process.env.MEMBER_AUTHOR_ID, password });
  const project = projectConfig(process.env.MEMBER_PROJECT ?? community.projects[0].key);
  await db.member.create({ data: { projectKey: project.key, login: input.login, displayName: input.displayName, platform: input.platform,
    authorId: normalizeAuthor(input.platform, input.authorId), passwordHash: await argon2.hash(password, { type: argon2.argon2id }) } });
  console.log("已创建成员", input.login);
  if (!process.env.MEMBER_PASSWORD) console.log("初始密码（请妥善保存）", password);
}
main().catch(() => { console.error("创建失败，请检查字段、平台身份、数据库连接以及账号是否已存在"); process.exitCode = 1; })
  .finally(() => db.$disconnect());
