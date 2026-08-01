import Link from "next/link";
import { Home } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="pix">
      <header className="pix-topbar">
        <Link href="/" className="pix-home-link">
          <Home size={16} /> 返回首页
        </Link>
      </header>
      <div className="pix-auth-body">{children}</div>
    </main>
  );
}
