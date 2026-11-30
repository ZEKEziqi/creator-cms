import { z } from "zod";
import config from "../config/community.json";
import { ruleSchema } from "./rules";

export const communitySchema = z.object({
  name: z.string().trim().min(1).max(48),
  workspace: z.string().trim().min(1).max(48),
  pointsLabel: z.string().trim().min(1).max(16),
  accent: z.string().regex(/^#[a-f0-9]{6}$/i),
  rule: ruleSchema,
  projects: z.array(z.object({
    key: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/), name: z.string().trim().min(1).max(64), rule: ruleSchema.optional(),
  })).min(1).refine(list => new Set(list.map(p => p.key)).size === list.length, "项目标识重复"),
});
export const community = communitySchema.parse(config);

export function projectConfig(key: string) {
  const project = community.projects.find(p => p.key === key);
  if (!project) throw new Error("成员所属项目未配置");
  return { ...project, rule: project.rule ?? community.rule };
}
