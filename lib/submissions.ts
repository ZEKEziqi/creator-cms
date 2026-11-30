import { Prisma, type Member } from "@prisma/client";
import { db } from "./db";
import { projectConfig } from "./community";
import { calculateVideoPoints, eligibilityError, ruleSnapshot } from "./rules";
import { normalizeAuthor, type Evidence, type VideoKey } from "./video";

export class SubmissionError extends Error {}

export async function createSubmission(member: Pick<Member, "id" | "platform" | "projectKey">, key: VideoKey, requestKey: string) {
  if (key.platform !== member.platform) throw new SubmissionError("作品平台与已绑定的账号不一致");
  try {
    return await db.video.create({ data: {
      memberId: member.id, ...key, requestKey, snapshot: { version: "likes-v1", projectKey: member.projectKey, rule: projectConfig(member.projectKey).rule },
    } });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const same = await db.video.findUnique({ where: { memberId_requestKey: { memberId: member.id, requestKey } } });
    if (same && same.platform === key.platform && same.photoId === key.photoId) return same;
    throw new SubmissionError(same ? "本次请求已用于其他作品" : "该作品已提交，请查看审核记录");
  }
}

export async function settle(id: string, evidence: Evidence | null) {
  return db.$transaction(async tx => {
    const video = await tx.video.findUniqueOrThrow({ where: { id }, include: { member: { select: { platform: true, authorId: true } } } });
    if (video.status !== "PROCESSING") return;
    if (evidence && (evidence.platform !== video.platform || evidence.photoId !== video.photoId)) throw new Error("作品标识不匹配");
    const { rule } = ruleSnapshot.parse(video.snapshot);
    let reason: string | null = "数据源没有找到这条作品";
    if (evidence) {
      reason = video.member.platform === evidence.platform && normalizeAuthor(evidence.platform, evidence.authorId) === video.member.authorId
        ? eligibilityError(evidence.likes, new Date(evidence.publishedAt), video.createdAt, rule)
        : "作品作者与绑定账号不一致";
    }
    const points = !reason && evidence ? calculateVideoPoints(evidence.likes, rule) : 0;
    const status = points > 0 ? "APPROVED" : "REJECTED";
    const changed = await tx.video.updateMany({ where: { id, status: "PROCESSING" },
      data: { status, reason, points, likes: evidence?.likes ?? null } });
    if (!changed.count) return;
    if (points > 0) {
      const account = await tx.member.update({ where: { id: video.memberId }, data: { balance: { increment: points } } });
      await tx.ledger.create({ data: { memberId: account.id, videoId: id, amount: points, balanceAfter: account.balance } });
    }
    await tx.audit.create({ data: { videoId: id, decision: status,
      evidence: { source: evidence ?? null, reason, points, snapshot: video.snapshot } } });
  });
}
