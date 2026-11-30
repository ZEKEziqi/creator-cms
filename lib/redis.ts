import { Redis } from "ioredis";

export function redisOptions() {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  if (!["redis:", "rediss:"].includes(url.protocol)) throw new Error("REDIS_URL 无效");
  return { host: url.hostname, port: Number(url.port || 6379),
    username: decodeURIComponent(url.username) || undefined, password: decodeURIComponent(url.password) || undefined,
    db: Number(url.pathname.slice(1) || 0), tls: url.protocol === "rediss:" ? {} : undefined };
}
const globalCache = globalThis as unknown as { loginRedis?: Redis };
export function loginRedis() {
  return globalCache.loginRedis ??= new Redis({ ...redisOptions(), maxRetriesPerRequest: 1 });
}
