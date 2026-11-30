import { z } from "zod";
import { canonicalDouyinVideoUrl, canonicalKuaishouVideoUrl } from "./canonical-url";

export const platformSchema = z.enum(["demo", "kuaishou", "douyin"]);
export type Platform = z.infer<typeof platformSchema>;
export type VideoKey = { platform: Platform; photoId: string };
export function normalizeAuthor(platform: Platform, id: string) {
  return platform === "kuaishou" ? id.trim().toLowerCase() : id.trim();
}

export function parseLink(input: string): VideoKey {
  const match = input.match(/https?:\/\/[^\s，。！？；）)】]+/i);
  let url: URL | undefined;
  try { if (match) url = new URL(match[0]); } catch { /* handled below */ }
  if (url && !url.username && !url.password && !url.port) {
    const path = url.pathname.replace(/\/$/, "");
    const id = path.split("/").pop() ?? "";
    if (url.hostname === "video.example" && path === "/clip/" + id && /^[\w-]{1,96}$/.test(id)) return { platform: "demo", photoId: id };
    if (["kuaishou.com", "www.kuaishou.com"].includes(url.hostname) && id.length <= 96 &&
      canonicalKuaishouVideoUrl(id) === "https://www.kuaishou.com" + path) return { platform: "kuaishou", photoId: id };
    if (["douyin.com", "www.douyin.com"].includes(url.hostname) && id.length <= 96 &&
      canonicalDouyinVideoUrl(id) === "https://www.douyin.com" + path) return { platform: "douyin", photoId: id };
  }
  throw new Error("请粘贴包含作品 ID 的完整作品链接");
}

export const evidenceSchema = z.object({
  platform: platformSchema, photoId: z.string().min(1).max(96), authorId: z.string().trim().min(1).max(128),
  likes: z.number().int().min(0).max(2147483647), publishedAt: z.string().datetime({ offset: true }),
});
export type Evidence = z.infer<typeof evidenceSchema>;
