import { z } from "zod";

const integer = z.number().int().positive().max(2147483647);
export const ruleSchema = z.object({
  minimumLikes: integer, fixedTierMaxLikes: integer, fixedTierPoints: integer,
  likesDivisor: integer, maximumPoints: integer, submissionWindowDays: integer,
}).refine(r => r.minimumLikes <= r.fixedTierMaxLikes && r.fixedTierPoints <= r.maximumPoints &&
  r.likesDivisor <= r.fixedTierMaxLikes + 1,
  "积分规则的阈值或上限无效");

export type PointRule = z.infer<typeof ruleSchema>;
export const ruleSnapshot = z.object({ version: z.literal("likes-v1"), rule: ruleSchema });

export function calculateVideoPoints(likes: number, rule: PointRule) {
  if (!Number.isSafeInteger(likes) || likes < rule.minimumLikes) return 0;
  if (likes <= rule.fixedTierMaxLikes) return rule.fixedTierPoints;
  return Math.min(rule.maximumPoints, Math.floor(likes / rule.likesDivisor));
}

export function eligibilityError(likes: number, publishedAt: Date, submittedAt: Date, rule: PointRule) {
  if (likes < rule.minimumLikes) return `作品点赞数未达到 ${rule.minimumLikes}`;
  const age = submittedAt.getTime() - publishedAt.getTime();
  if (!Number.isFinite(age) || age < -5 * 60_000) return "作品发布时间异常";
  if (age > rule.submissionWindowDays * 86_400_000) return "作品已超过投稿期限";
  return null;
}
