"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { login, submitVideo } from "./actions";

export function LoginForm() {
  const [message, action, pending] = useActionState(login, "");
  return <form action={action} className="stack">
    <label>成员账号<input name="login" autoComplete="username" required maxLength={64} /></label>
    <label>密码<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
    {message && <p role="alert" className="error">{message}</p>}
    <button disabled={pending}>{pending ? "登录中…" : "登录"}</button>
  </form>;
}

export function SubmissionForm({ requestKey }: { requestKey: string }) {
  const [state, action, pending] = useActionState(submitVideo, { message: "", ok: false, key: requestKey });
  const [url, setUrl] = useState("");
  useEffect(() => { if (state.ok) setUrl(""); }, [state]);
  return <form action={action} className="stack">
    <input type="hidden" name="key" value={state.key} />
    <label>作品链接<input name="url" value={url} onChange={e => setUrl(e.target.value)} maxLength={1000}
      placeholder="粘贴作品长链接或包含长链接的分享文案" required /></label>
    <button disabled={pending || !url.trim()}>{pending ? "正在提交…" : "提交作品"}</button>
    {state.message && <p role="status" className={state.ok ? "success" : "error"}>{state.message}</p>}
  </form>;
}

export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    const handle = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 2500);
    return () => clearInterval(handle);
  }, [router]);
  return null;
}
