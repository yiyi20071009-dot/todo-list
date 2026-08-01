import { TutorialStep } from "./tutorial-step";
import { CodeBlock } from "./code-block";

const create = `create table notes (
  id bigserial primary key,
  title text
);

insert into notes(title)
values
  ('Today I created a Supabase project.'),
  ('I added some data and queried it from Next.js.'),
  ('It was awesome!');
`.trim();

const rls = `alter table notes enable row level security;
create policy "Allow public read access" on notes
for select
using (true);`.trim();

const server = `import { createClient } from '@/lib/supabase/server'

export default async function Page() {
  const supabase = await createClient()
  const { data: notes } = await supabase.from('notes').select()

  return <pre>{JSON.stringify(notes, null, 2)}</pre>
}
`.trim();

const client = `'use client'

import { createClient } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'

export default function Page() {
  const [notes, setNotes] = useState<any[] | null>(null)
  const supabase = createClient()

  useEffect(() => {
    const getData = async () => {
      const { data } = await supabase.from('notes').select()
      setNotes(data)
    }
    getData()
  }, [])

  return <pre>{JSON.stringify(notes, null, 2)}</pre>
}
`.trim();

export function FetchDataSteps() {
  return (
    <ol className="flex flex-col gap-6">
      <TutorialStep title="创建数据表并插入一些数据">
        <p>
          前往你的 Supabase 项目的{" "}
          <a
            href="https://supabase.com/dashboard/project/_/editor"
            className="font-bold hover:underline text-foreground/80"
            target="_blank"
            rel="noreferrer"
          >
            表编辑器
          </a>{" "}
          创建一张表并插入一些示例数据。如果一时没灵感，可以把下面这段直接粘贴到{" "}
          <a
            href="https://supabase.com/dashboard/project/_/sql/new"
            className="font-bold hover:underline text-foreground/80"
            target="_blank"
            rel="noreferrer"
          >
            SQL 编辑器
          </a>{" "}
          里，然后点击「运行」！
        </p>
        <CodeBlock code={create} />
      </TutorialStep>

      <TutorialStep title="开启行级安全（RLS）">
        <p>
          Supabase 默认开启行级安全（RLS）。要查询 <code>notes</code>{" "}
          表里的数据，你需要先添加一条策略。可以在{" "}
          <a
            href="https://supabase.com/dashboard/project/_/editor"
            className="font-bold hover:underline text-foreground/80"
            target="_blank"
            rel="noreferrer"
          >
            表编辑器
          </a>{" "}
          或{" "}
          <a
            href="https://supabase.com/dashboard/project/_/sql/new"
            className="font-bold hover:underline text-foreground/80"
            target="_blank"
            rel="noreferrer"
          >
            SQL 编辑器
          </a>{" "}
          中完成。
        </p>
        <p>例如，运行下面这段 SQL 即可允许公开读取：</p>
        <CodeBlock code={rls} />
        <p>
          想深入了解 RLS，可以查看{" "}
          <a
            href="https://supabase.com/docs/guides/auth/row-level-security"
            className="font-bold hover:underline text-foreground/80"
            target="_blank"
            rel="noreferrer"
          >
            Supabase 文档
          </a>
          。
        </p>
      </TutorialStep>

      <TutorialStep title="在 Next.js 中查询 Supabase 数据">
        <p>
          要在异步服务端组件中创建 Supabase 客户端并查询数据，请在{" "}
          <span className="relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-xs font-medium text-secondary-foreground border">
            /app/notes/page.tsx
          </span>{" "}
          新建一个 page.tsx 文件，并加入以下内容。
        </p>
        <CodeBlock code={server} />
        <p>或者，你也可以使用客户端组件。</p>
        <CodeBlock code={client} />
      </TutorialStep>

      <TutorialStep title="探索 Supabase UI 组件库">
        <p>
          前往{" "}
          <a
            href="https://supabase.com/ui"
            className="font-bold hover:underline text-foreground/80"
          >
            Supabase UI 组件库
          </a>{" "}
          试试安装一些区块。例如，运行下面命令即可安装一个实时聊天区块：
        </p>
        <CodeBlock
          code={
            "npx shadcn@latest add https://supabase.com/ui/r/realtime-chat-nextjs.json"
          }
        />
      </TutorialStep>

      <TutorialStep title="一个周末上线，轻松扩展到百万用户！">
        <p>你已经准备好把产品推向世界了！🚀</p>
      </TutorialStep>
    </ol>
  );
}
