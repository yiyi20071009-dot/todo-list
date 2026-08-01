"use client";

import { cn, translateAuthError } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function UpdatePasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.updateUser({ password });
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
        <div className="title-en">NEW PWD</div>
        <h1 className="title-cn">设置新密码</h1>
        <p className="subtitle">请在下方输入你的新密码</p>
      </div>
      <form onSubmit={handleUpdatePassword}>
        <div className="field">
          <label htmlFor="password" className="label">
            新密码
          </label>
          <input
            id="password"
            type="password"
            className="input"
            placeholder="新密码"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="pix-error">{error}</p>}
        <button type="submit" className="btn btn-accent full" disabled={isLoading}>
          {isLoading ? "保存中…" : "保存新密码"}
        </button>
      </form>
    </div>
  );
}
