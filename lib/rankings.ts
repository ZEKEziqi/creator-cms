import { db } from "./db";

export function topMembers(projectKey: string) {
  return db.member.findMany({ where: { projectKey, balance: { gt: 0 } }, orderBy: [{ balance: "desc" }, { id: "asc" }],
    take: 10, select: { displayName: true, balance: true, id: true } });
}
