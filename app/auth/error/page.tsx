import { Suspense } from "react";
import { translateAuthError } from "@/lib/utils";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  const params = await searchParams;

  return (
    <>
      {params?.error ? (
        <p className="pix-error">错误详情：{translateAuthError(params.error)}</p>
      ) : (
        <p className="pix-muted">发生了一个未知错误。</p>
      )}
    </>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  return (
    <div className="pix-auth-inner">
      <div className="card">
        <div className="auth-head">
          <div className="title-en">ERROR</div>
          <h1 className="title-cn">出错了</h1>
          <p className="subtitle">抱歉，操作过程中出现了问题。</p>
        </div>
        <Suspense>
          <ErrorContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
