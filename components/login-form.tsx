"use client";

import { cn, translateAuthError } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      // 已登录，跳回首页
      router.push("/");
    } catch (error: unknown) {
      setError(
        translateAuthError(
          error instanceof Error ? error.message : "操作失败，请稍后重试"
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("card", className)} {...props}>
      <div className="auth-head">
        <div className="title-en">SIGN IN</div>
        <h1 className="title-cn">登录</h1>
        <p className="subtitle">输入邮箱登录你的账户</p>
      </div>
      <form onSubmit={handleLogin}>
        <div className="field">
          <label htmlFor="email" className="label">
            邮箱
          </label>
          <input
            id="email"
            type="email"
            className="input"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <div className="label-row">
            <label htmlFor="password" className="label">
              密码
            </label>
            <Link href="/auth/forgot-password" className="link-accent">
              忘记密码？
            </Link>
          </div>
          <input
            id="password"
            type="password"
            className="input"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="pix-error">{error}</p>}
        <button type="submit" className="btn btn-accent full" disabled={isLoading}>
          {isLoading ? "登录中…" : "登录"}
        </button>
      </form>
      <div className="form-foot">
        还没有账户？<Link href="/auth/sign-up" className="link-accent">去注册</Link>
      </div>
    </div>
  );
}
