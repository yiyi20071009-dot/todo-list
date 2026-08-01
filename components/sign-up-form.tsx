"use client";

import { cn, translateAuthError } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignUpForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    if (password !== repeatPassword) {
      setError("两次输入的密码不一致");
      setIsLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) throw error;
      router.push("/auth/sign-up-success");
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
        <div className="title-en">SIGN UP</div>
        <h1 className="title-cn">注册</h1>
        <p className="subtitle">创建一个新账户</p>
      </div>
      <form onSubmit={handleSignUp}>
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
          <label htmlFor="password" className="label">
            密码
          </label>
          <input
            id="password"
            type="password"
            className="input"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="repeat-password" className="label">
            确认密码
          </label>
          <input
            id="repeat-password"
            type="password"
            className="input"
            required
            value={repeatPassword}
            onChange={(e) => setRepeatPassword(e.target.value)}
          />
        </div>
        {error && <p className="pix-error">{error}</p>}
        <button type="submit" className="btn btn-accent full" disabled={isLoading}>
          {isLoading ? "注册中…" : "注册"}
        </button>
      </form>
      <div className="form-foot">
        已有账户？<Link href="/auth/login" className="link-accent">去登录</Link>
      </div>
    </div>
  );
}
