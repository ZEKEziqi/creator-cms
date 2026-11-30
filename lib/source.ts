import { evidenceSchema, type Evidence, type VideoKey } from "./video";

export function sourceMode() {
  const mode = process.env.VIDEO_SOURCE ?? "demo";
  if (mode !== "demo" && mode !== "http") throw new Error("VIDEO_SOURCE 配置无效");
  return mode;
}

export async function readEvidence(key: VideoKey, submittedAt: Date): Promise<Evidence | null> {
  if (sourceMode() === "demo") {
    if (key.platform !== "demo" || !["first-cut", "quiet-cut"].includes(key.photoId)) return null;
    return { ...key, authorId: "demo-editor", likes: key.photoId === "first-cut" ? 135 : 1,
      publishedAt: new Date(submittedAt.getTime() - 3_600_000).toISOString() };
  }
  if (key.platform === "demo") return null;
  const endpoint = new URL(process.env.VIDEO_PROVIDER_URL ?? "");
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) throw new Error("请配置 HTTPS 视频数据源");
  endpoint.searchParams.set("platform", key.platform);
  endpoint.searchParams.set("photoId", key.photoId);
  const token = process.env.VIDEO_PROVIDER_TOKEN;
  const reply = await fetch(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  if (reply.status === 404) return null;
  if (!reply.ok) throw new Error("视频数据源暂不可用");
  const evidence = evidenceSchema.parse(await reply.json());
  if (evidence.platform !== key.platform || evidence.photoId !== key.photoId) throw new Error("数据源返回的作品标识不匹配");
  return evidence;
}
