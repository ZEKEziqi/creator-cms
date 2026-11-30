import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const cookieName = "creator_session";
const sessionDigest = (token: string) => createHash("sha256").update(token).digest("hex");
export async function currentMember() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { digest: sessionDigest(token) },
    select: { expiresAt: true, member: { select: { id: true, displayName: true, platform: true, projectKey: true, balance: true } } } });
  return session && session.expiresAt > new Date() ? session.member : null;
}
export async function requireMember() {
  const member = await currentMember();
  if (!member) redirect("/login");
  return member;
}
export async function startSession(memberId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 86_400_000);
  const origin = new URL(process.env.APP_ORIGIN ?? "http://localhost:3000");
  const secure = origin.protocol === "https:";
  if (!secure && !(origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))) throw new Error("公网部署需要 HTTPS");
  await db.session.create({ data: { digest: sessionDigest(token), memberId, expiresAt } });
  (await cookies()).set(cookieName, token, { path: "/", httpOnly: true, sameSite: "lax", secure, expires: expiresAt });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { digest: sessionDigest(token) } });
  jar.delete(cookieName);
}
