"use client";

// 全局错误边界：客户端 JS 报错时显示错误信息，而不是白屏
// 方便排查手机浏览器兼容性问题
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main style={{ padding: 24, fontFamily: "system-ui, sans-serif", color: "#c0392b" }}>
      <h2 style={{ marginBottom: 12 }}>页面出错了</h2>
      <p style={{ wordBreak: "break-all", fontSize: 14, lineHeight: 1.6 }}>
        {error?.message || "未知错误"}
      </p>
      {error?.digest && (
        <p style={{ fontSize: 12, color: "#888", marginTop: 8 }}>
          错误代码：{error.digest}
        </p>
      )}
      <button
        onClick={reset}
        style={{
          marginTop: 16,
          padding: "8px 16px",
          background: "#2c2c2c",
          color: "#faf6ef",
          border: "none",
          borderRadius: 6,
          cursor: "pointer",
        }}
      >
        重试
      </button>
    </main>
  );
}
