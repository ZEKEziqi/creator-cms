import { randomUUID } from "node:crypto";
import { community, projectConfig } from "../lib/community";
import { requireMember } from "../lib/session";
import { sourceMode } from "../lib/source";
import { db } from "../lib/db";
import { topMembers } from "../lib/rankings";
import { RefreshWhilePending, SubmissionForm } from "./forms";
import { logout } from "./actions";

const statusLabel = { PROCESSING: "审核中", APPROVED: "已通过", REJECTED: "已驳回" };
export default async function Home() {
  const member = await requireMember();
  const project = projectConfig(member.projectKey);
  const [videos, ranking, ledger] = await Promise.all([
    db.video.findMany({ where: { memberId: member.id }, orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, photoId: true, status: true, reason: true, points: true } }),
    topMembers(member.projectKey),
    db.ledger.findMany({ where: { memberId: member.id }, orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, amount: true, balanceAfter: true, video: { select: { photoId: true } } } }),
  ]);
  return <main className="shell">
    <header className="top"><div className="brand"><span aria-hidden="true">◆</span>{community.name}</div>
      <form action={logout}><button className="quiet">退出登录</button></form></header>
    <section className="hero"><div><p className="kicker">{project.name}</p><h1>{community.workspace}</h1>
      <p>{member.displayName}</p></div><div className="balance"><small>我的{community.pointsLabel}</small><strong>{member.balance.toLocaleString("zh-CN")}</strong></div></section>
    <div className="grid"><div className="column">
      <section><h2>提交作品</h2><p className="muted">投稿期限 {project.rule.submissionWindowDays} 天，至少 {project.rule.minimumLikes} 个赞。</p>
        {sourceMode() === "demo" && <p className="hint">演示作品 <code>https://video.example/clip/first-cut</code></p>}
        <SubmissionForm requestKey={randomUUID()} /></section>
      <section><h2>最近投稿</h2>{videos.length === 0 ? <p className="muted">还没有投稿记录。</p> :
        <ul>{videos.map(v => <li key={v.id}><div><b>{v.photoId}</b>{v.reason && <small>{v.reason}</small>}</div>
          <span className={v.status === "REJECTED" ? "error" : ""}>{statusLabel[v.status]}{v.points > 0 && " · +" + v.points}</span></li>)}</ul>}</section>
    </div><div className="column">
      <section><h2>项目积分榜</h2>{ranking.length === 0 ? <p className="muted">首笔积分入账后显示排名。</p> :
        <ol>{ranking.map((m,i) => <li key={m.id}><span>{i + 1}. {m.displayName}</span><b>{m.balance}</b></li>)}</ol>}</section>
      <section><h2>我的积分流水</h2>{ledger.length === 0 ? <p className="muted">暂无积分流水。</p> :
        <ul>{ledger.map(e => <li key={e.id}><div><b>{e.video.photoId}</b><small>入账后 {e.balanceAfter} 分</small></div><span>+{e.amount}</span></li>)}</ul>}</section>
    </div></div>
    {videos.some(v => v.status === "PROCESSING") && <RefreshWhilePending />}</main>;
}
