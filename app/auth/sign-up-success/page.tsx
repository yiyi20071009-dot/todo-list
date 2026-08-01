import Link from "next/link";
import { Mail } from "lucide-react";

export default function Page() {
  return (
    <div className="pix-auth-inner">
      <div className="card">
        <div className="auth-head">
          <div className="title-en">WELCOME</div>
          <h1 className="title-cn">注册成功</h1>
          <p className="subtitle">请查收邮件完成验证</p>
        </div>
        <p className="pix-muted">
          你已成功注册。请在登录前查收验证邮件，点击其中的链接激活你的账户。
        </p>
        <div className="form-foot">
          <Link
            href="/auth/login"
            className="link-accent"
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Mail size={16} /> 前往登录
          </Link>
        </div>
      </div>
    </div>
  );
}
