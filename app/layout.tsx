import type { CSSProperties, ReactNode } from "react";
import { community } from "../lib/community";
import "./style.css";

export const metadata = { title: community.name + " · " + community.workspace };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="zh-CN"><body style={{ "--accent": community.accent } as CSSProperties}>{children}</body></html>;
}
