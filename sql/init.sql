-- ============================================================
-- Todo List 应用 · Supabase 后端初始化 SQL
-- 内容：todos 表结构 + 索引 + updated_at 触发器 + RLS 策略
-- 适用：PostgreSQL / Supabase
-- 执行方式：Supabase 控制台 → SQL Editor 粘贴运行，或用 Supabase CLI 迁移
-- ============================================================

-- ------------------------------------------------------------
-- 1) 创建 todos 表
--    字段映射（对应前端 Todo 模型）：
--      content   <-> 前端 Todo.text   （待办内容）
--      is_done   <-> 前端 Todo.done   （是否完成）
--      user_id   <-> 当前登录用户 id  （隔离多用户数据）
-- ------------------------------------------------------------
create table if not exists public.todos (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  content     text        not null,
  image_url   text,
  due_date    timestamptz,
  priority    text,
  is_done     boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 索引：按用户分组 + 创建时间倒序读取
create index if not exists todos_user_id_created_at_idx
  on public.todos (user_id, created_at desc);

comment on table  public.todos is '用户待办事项';
comment on column public.todos.content is '待办内容（对应前端 Todo.text）';
comment on column public.todos.image_url is '配图对象路径（如 <uid>/<文件>），private bucket 下展示时用 createSignedUrl 生成临时 URL；允许为空';
comment on column public.todos.due_date is '截止时间（AI 解析得到，ISO 8601）；允许为空';
comment on column public.todos.priority is '优先级：高/中/低（AI 解析得到）；允许为空';
comment on column public.todos.is_done is '是否完成（对应前端 Todo.done）';

-- ------------------------------------------------------------
-- 2) updated_at 自动维护（每次更新行时刷新）
-- ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists todos_set_updated_at on public.todos;
create trigger todos_set_updated_at
  before update on public.todos
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 3) 开启行级安全（RLS）
--    开启后，默认所有操作都被拒绝，必须显式授权
-- ------------------------------------------------------------
alter table public.todos enable row level security;

-- ------------------------------------------------------------
-- 4) RLS 策略
-- ------------------------------------------------------------

-- 4.1 读取：登录用户只能看到「自己」的待办
drop policy if exists "todos_select_own" on public.todos;
create policy "todos_select_own"
  on public.todos
  for select
  using (auth.uid() = user_id);

-- 4.2 新增：只有登录后才能添加，且待办必须归属当前用户
--      auth.uid() 为 null 即未登录 → 插入被拒绝
--      auth.uid() != user_id 即越权 → 插入被拒绝
drop policy if exists "todos_insert_authenticated" on public.todos;
create policy "todos_insert_authenticated"
  on public.todos
  for insert
  with check (auth.uid() = user_id);

-- 4.3 修改：只能改「自己」的待办
drop policy if exists "todos_update_own" on public.todos;
create policy "todos_update_own"
  on public.todos
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.4 删除：只能删「自己」的待办
drop policy if exists "todos_delete_own" on public.todos;
create policy "todos_delete_own"
  on public.todos
  for delete
  using (auth.uid() = user_id);
