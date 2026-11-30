"use server";

import { createHash, randomUUID } from "node:crypto";
import argon2 from "argon2";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../lib/db";
import { endSession, requireMember, startSession } from "../lib/session";
import { loginRedis } from "../lib/redis";
import { createSubmission, SubmissionError } from "../lib/submissions";
import { parseLink } from "../lib/video";
import { sourceMode } from "../lib/source";

export async function login(_: string, form: FormData) {
  const id = String(form.get("login") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!/^[a-z0-9_-]{2,64}$/.test(id) || !password || password.length > 128) return "账号或密码有误";
  const redis = loginRedis();
  const key = "creator:login:" + createHash("sha256").update(id).digest("hex");
  const counter = "local n=redis.call('INCR', KEYS[1]); if n==1 then redis.call('EXPIRE', KEYS[1], 900) end; return n";
  try {
    if (Number(await redis.eval(counter, 1, key)) > 10) return "尝试次数过多，请在 15 分钟后再试";
    const member = await db.member.findUnique({ where: { login: id }, select: { id: true, passwordHash: true } });
    if (!member || !(await argon2.verify(member.passwordHash, password))) return "账号或密码有误";
    await startSession(member.id);
    await redis.del(key);
  } catch { return "登录服务暂时不可用，请稍后重试"; }
  redirect("/");
}
export async function logout() { await endSession(); redirect("/login"); }

export type SubmissionState = { message: string; ok: boolean; key: string };
export async function submitVideo(_: SubmissionState, form: FormData): Promise<SubmissionState> {
  const member = await requireMember();
  const result = z.object({ url: z.string().trim().min(1).max(1000), key: z.string().uuid() })
    .safeParse({ url: form.get("url"), key: form.get("key") });
  if (!result.success) return { ok: false, message: "请填写有效的作品链接", key: randomUUID() };
  const { url, key } = result.data;
  let work;
  try { work = parseLink(url); } catch { return { ok: false, message: "请粘贴包含作品 ID 的完整作品链接", key }; }
  if ((work.platform === "demo") !== (sourceMode() === "demo")) return { ok: false, message: "该链接不属于站点启用的数据源", key };
  try {
    await createSubmission(member, work, key);
  } catch (error) {
    return { ok: false, message: error instanceof SubmissionError ? error.message : "暂时无法保存，请重试", key };
  }
  revalidatePath("/");
  return { ok: true, message: "作品已提交，审核结果会在下方更新", key: randomUUID() };
}
