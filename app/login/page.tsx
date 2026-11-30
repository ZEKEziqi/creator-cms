import { redirect } from "next/navigation";
import { currentMember } from "../../lib/session";
import { community } from "../../lib/community";
import { LoginForm } from "../forms";

export default async function LoginPage() {
  if (await currentMember()) redirect("/");
  return <main className="login"><header className="brand"><span aria-hidden="true">◆</span>{community.name}</header>
    <section className="login-box"><p className="kicker">{community.workspace}</p><h1>成员登录</h1>
      <p className="muted">使用项目负责人为你开通的账号登录。</p><LoginForm /></section></main>;
}
