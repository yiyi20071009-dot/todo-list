"use client";

import { cn, translateAuthError } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useState } from "react";

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      // 该链接需在 Supabase 控制台的 Auth → URL Configuration 中配置为允许跳转地址
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });
      if (error) throw error;
      setSuccess(true);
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

  if (success) {
    return (
      <div className={cn("card", className)} {...props}>
        <div className="auth-head">
          <div className="title-en">EMAIL</div>
          <h1 className="title-cn">查看你的邮箱</h1>
          <p className="subtitle">重置密码的指引已发送</p>
        </div>
        <p className="pix-muted">
          如果你使用邮箱和密码注册，将会收到一封重置密码的邮件。
        </p>
        <div className="form-foot">
          <Link href="/auth/login" className="link-accent">返回登录</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("card", className)} {...props}>
      <div className="auth-head">
        <div className="title-en">RESET</div>
        <h1 className="title-cn">重置密码</h1>
        <p className="subtitle">输入你的邮箱，我们会发送重置链接</p>
      </div>
      <form onSubmit={handleForgotPassword}>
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
        {error && <p className="pix-error">{error}</p>}
        <button type="submit" className="btn btn-accent full" disabled={isLoading}>
          {isLoading ? "发送中…" : "发送重置邮件"}
        </button>
      </form>
      <div className="form-foot">
        已有账户？<Link href="/auth/login" className="link-accent">去登录</Link>
      </div>
    </div>
  );
}
