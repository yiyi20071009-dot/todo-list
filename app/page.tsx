"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "@/components/logout-button";
import {
  Plus,
  Check,
  X,
  Trash2,
  Pencil,
  ListTodo,
  StickyNote,
  LogIn,
  UserPlus,
  ImagePlus,
  Loader2,
  Sparkles,
  Mic,
  Square,
} from "lucide-react";

type Todo = { id: string; text: string; done: boolean; imageUrl?: string | null; due?: string | null; priority?: string | null };

// 数据库行结构（对应 public.todos 的列名），用于 Realtime 事件 payload 解析
type TodoRow = {
  id: string;
  content: string;
  is_done: boolean;
  image_url: string | null;
  due_date: string | null;
  priority: string | null;
};

// 便签卡片底色轮换（黄 / 草绿 / 湖蓝 / 金 的浅色调）
const CARD_COLORS = ["#FBE8A6", "#D9E8DE", "#D7E5EF", "#F3E7BC"];

// 把 ISO 时间格式化为「MM-DD HH:mm」（用于卡片上的截止时间标签）
function fmtDue(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 私有 bucket 下，image_url 存的是对象路径（<uid>/<文件>），
// 展示时用 createSignedUrl 生成带时效的临时 URL（避免签名 URL 过期问题）。
function TodoImage({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setFailed(false);
    const supabase = createClient();
    supabase.storage
      .from("my-todo")
      .createSignedUrl(path, 3600)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error || !data) {
          console.error("获取图片签名地址失败：", error);
          setFailed(true);
        } else {
          setUrl(data.signedUrl);
        }
      });
    return () => {
      alive = false;
    };
  }, [path]);

  if (failed) return <div className="img-thumb img-failed">图不可用</div>;
  if (!url) return <div className="img-thumb img-skeleton" />;
  return (
    <img
      className="img-thumb"
      src={url}
      alt="待办配图"
      onError={() => setFailed(true)}
    />
  );
}

export default function Home() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  // 登录态：用于切换右上角按钮（登录/注册 ↔ 退出登录）
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // 列表加载态（首次拉取该用户的 todos）
  const [todosLoading, setTodosLoading] = useState(false);

  // 图片上传态：正在上传的 todo id（用于转圈 + 禁用按钮）
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  // AI 解析态：解析中禁用按钮 + 显示转圈
  const [parsing, setParsing] = useState(false);
  // 语音录音态
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTodoRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const router = useRouter();

  // 1) 监听登录态
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setAuthLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // 2) 登录态变化 → 拉取（或清空）该用户的 todos
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setTodos([]);
      return;
    }
    const supabase = createClient();
    let alive = true;
    (async () => {
      setTodosLoading(true);
      const { data, error } = await supabase
        .from("todos")
        .select("id, content, is_done, image_url, due_date, priority")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (!alive) return;
      if (error) {
        console.error("拉取 todos 失败：", error);
        setTodos([]);
      } else {
        setTodos(
          (data ?? []).map((r) => ({
            id: r.id,
            text: r.content,
            done: r.is_done,
            imageUrl: r.image_url,
            due: r.due_date,
            priority: r.priority,
          }))
        );
      }
      setTodosLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [user, authLoading]);

  // 3) Realtime 订阅：登录后监听 todos 表的增/改/删，自动同步到本视图
  //    - 仅订阅当前用户的数据（filter user_id=eq.<uid>），跨用户隔离
  //    - 与现有乐观更新互补：本地操作即时反馈，他人的改动也实时进来
  useEffect(() => {
    if (authLoading || !user) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`todos-realtime-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "todos",
          filter: `user_id=eq.${user.id}`,
        },
        (payload: RealtimePostgresChangesPayload<TodoRow>) => {
          if (payload.eventType === "INSERT") {
            const r = payload.new;
            setTodos((prev) => {
              // 已存在（本地乐观新增已写入）→ 用 DB 数据覆盖一次，避免重复
              if (prev.some((t) => t.id === r.id)) {
                return prev.map((t) =>
                  t.id === r.id
                    ? { id: r.id, text: r.content, done: r.is_done, imageUrl: r.image_url, due: r.due_date, priority: r.priority }
                    : t
                );
              }
              return [
                { id: r.id, text: r.content, done: r.is_done, imageUrl: r.image_url, due: r.due_date, priority: r.priority },
                ...prev,
              ];
            });
          } else if (payload.eventType === "UPDATE") {
            const r = payload.new;
            setTodos((prev) =>
              prev.map((t) =>
                t.id === r.id
                  ? { id: r.id, text: r.content, done: r.is_done, imageUrl: r.image_url, due: r.due_date, priority: r.priority }
                  : t
              )
            );
          } else if (payload.eventType === "DELETE") {
            const r = payload.old as { id: string };
            setTodos((prev) => prev.filter((t) => t.id !== r.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, authLoading]);

  const remaining = todos.filter((t) => !t.done).length;

  // 3) 添加：写库成功后本地插入
  const addTodo = async () => {
    if (authLoading) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    const v = text.trim();
    if (!v) {
      inputRef.current?.focus();
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from("todos")
      .insert({ user_id: user.id, content: v, is_done: false })
      .select("id, content, is_done")
      .single();
    if (error) {
      console.error("添加 todo 失败：", error);
      return;
    }
    if (data) {
      setTodos((prev) => [
        { id: data.id, text: data.content, done: data.is_done },
        ...prev,
      ]);
    }
    setText("");
  };

  // 3.5) AI 智能解析：调 /api/parse-todo，把返回的每条任务分别写入 Supabase
  // overrideText 可选：语音流程转写完文字后直接传入，不等 setState 生效
  const aiParse = async (overrideText?: string) => {
    if (authLoading) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    const v = (overrideText ?? text).trim();
    if (!v) {
      inputRef.current?.focus();
      return;
    }
    setParsing(true);
    try {
      const resp = await fetch("/api/parse-todo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: v }),
      });
      const result = await resp.json().catch(() => ({}));
      // 区分两种情况：API 真的报错 vs DeepSeek 返回空数组（输入不算待办）
      const todos = Array.isArray(result?.todos) ? result.todos : null;
      if (!resp.ok) {
        throw new Error(result?.error || `HTTP ${resp.status}`);
      }
      if (todos === null || todos.length === 0) {
        // AI 没识别出任务，按原文字添加，不弹"失败"误导用户
        console.warn("AI 未识别出有效任务，按原文字直接添加：", v);
        await addTodo();
        return;
      }
      const supabase = createClient();
      const rows = result.todos.map((t: any) => ({
        user_id: user.id,
        content: String(t.text ?? "").trim(),
        is_done: false,
        due_date: t.due_date ?? null,
        priority: t.priority ?? null,
      }));
      const { data, error } = await supabase
        .from("todos")
        .insert(rows)
        .select("id, content, is_done, due_date, priority");
      if (error) throw error;
      if (data) {
        setTodos((prev) => [
          ...(data as any[]).map((r) => ({
            id: r.id,
            text: r.content,
            done: r.is_done,
            due: r.due_date,
            priority: r.priority,
          })),
          ...prev,
        ]);
      }
      setText("");
    } catch (e) {
      // 解析失败：提示用户，并自动按「直接添加」把原文字存为一条普通待办，不打断
      console.error("AI 解析失败，自动按直接添加处理：", e);
      alert("AI 智能解析失败，已按原文字直接添加");
      await addTodo();
    } finally {
      setParsing(false);
    }
  };

  // 3.6) 语音录音：MediaRecorder → /api/transcribe → 填入输入框（不自动解析，用户确认后再点 AI 解析）
  const startRecording = async () => {
    if (authLoading) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    // 浏览器兼容性检查
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      alert("你的浏览器不支持录音功能，请用 Chrome / Edge / Firefox 最新版");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        if (blob.size === 0) {
          alert("录音为空，请再试一次");
          return;
        }
        await transcribeAndFill(blob);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
      setRecSeconds(0);
      // 60 秒自动停止
      recTimerRef.current = setInterval(() => {
        setRecSeconds((s) => {
          if (s >= 59) {
            // 下一秒到 60，先停计时器再停录音
            if (recTimerRef.current) clearInterval(recTimerRef.current);
            recTimerRef.current = null;
            if (mediaRecorderRef.current?.state === "recording") {
              mediaRecorderRef.current.stop();
            }
            setRecording(false);
            return 60;
          }
          return s + 1;
        });
      }, 1000);
    } catch (e: any) {
      if (e?.name === "NotAllowedError" || e?.name === "PermissionDeniedError") {
        alert("麦克风权限被拒绝，请在浏览器地址栏点击 🔒 图标，允许麦克风访问后重试");
      } else if (e?.name === "NotFoundError") {
        alert("未检测到麦克风设备，请检查麦克风是否已连接");
      } else {
        alert("无法访问麦克风：" + (e?.message || "未知错误"));
      }
    }
  };

  const stopRecording = () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  // 转写：上传 audio blob → 服务端调硅基流动 → 把文字填入输入框
  const transcribeAndFill = async (blob: Blob) => {
    if (!user) return;
    setTranscribing(true);
    try {
      const formData = new FormData();
      formData.append("file", blob, "audio.webm");
      const resp = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });
      const result = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(result?.error || `转写失败 (HTTP ${resp.status})`);
      }
      const transcribedText: string = (result.text ?? "").trim();
      if (!transcribedText) {
        alert("语音识别结果为空，请靠近麦克风再说一次");
        return;
      }
      // 只填入输入框，让用户确认/修改后再手动点 AI 解析
      setText(transcribedText);
      inputRef.current?.focus();
    } catch (e) {
      console.error("语音转写失败：", e);
      alert("语音识别失败：" + (e as Error).message + "\n你可以手动输入文字");
    } finally {
      setTranscribing(false);
    }
  };

  // 4) 切换完成：乐观更新 + 失败回滚
  const toggleDone = async (id: string) => {
    const target = todos.find((t) => t.id === id);
    if (!target) return;
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
    const supabase = createClient();
    const { error } = await supabase
      .from("todos")
      .update({ is_done: !target.done })
      .eq("id", id);
    if (error) {
      console.error("更新完成状态失败：", error);
      setTodos((prev) =>
        prev.map((t) => (t.id === id ? { ...t, done: target.done } : t))
      );
    }
  };

  // 5) 删除：乐观更新 + 失败回滚
  const removeTodo = async (id: string) => {
    const before = todos;
    setTodos((prev) => prev.filter((t) => t.id !== id));
    const supabase = createClient();
    const { error } = await supabase.from("todos").delete().eq("id", id);
    if (error) {
      console.error("删除 todo 失败：", error);
      setTodos(before);
    }
  };

  const startEdit = (t: Todo) => {
    setEditingId(t.id);
    setEditText(t.text);
  };

  // 6) 编辑保存：乐观更新 + 失败回滚
  const saveEdit = async () => {
    const v = editText.trim();
    if (!v || !editingId) return;
    const id = editingId;
    const before = todos;
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, text: v } : t)));
    setEditingId(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("todos")
      .update({ content: v })
      .eq("id", id);
    if (error) {
      console.error("保存修改失败：", error);
      setTodos(before);
      setEditingId(id);
    }
  };

  const cancelEdit = () => setEditingId(null);

  // 7) 上传配图：校验 → 删旧图 → 传到 <uid>/<文件> → 写回 image_url
  const uploadImage = async (id: string, file: File) => {
    const todo = todos.find((t) => t.id === id);
    if (!todo || !user) return;
    if (!file.type.startsWith("image/")) {
      alert("只能上传图片文件");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("图片不能超过 5MB");
      return;
    }
    const supabase = createClient();
    setUploadingId(id);
    // 若已有图，先删旧文件（避免存储里堆积孤儿文件）
    if (todo.imageUrl) {
      await supabase.storage.from("my-todo").remove([todo.imageUrl]);
    }
    const ext = file.name.split(".").pop() || "png";
    const path = `${user.id}/${id}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("my-todo")
      .upload(path, file, { upsert: true, cacheControl: "3600" });
    if (upErr) {
      console.error("上传图片失败：", upErr);
      setUploadingId(null);
      return;
    }
    const { error: dbErr } = await supabase
      .from("todos")
      .update({ image_url: path })
      .eq("id", id);
    if (dbErr) {
      console.error("保存图片地址失败：", dbErr);
      setUploadingId(null);
      return;
    }
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, imageUrl: path } : t))
    );
    setUploadingId(null);
  };

  // 8) 移除配图：删存储文件 + 清空 image_url
  const removeImage = async (id: string) => {
    const todo = todos.find((t) => t.id === id);
    if (!todo || !todo.imageUrl) return;
    const supabase = createClient();
    await supabase.storage.from("my-todo").remove([todo.imageUrl]);
    const { error } = await supabase
      .from("todos")
      .update({ image_url: null })
      .eq("id", id);
    if (error) {
      console.error("移除图片失败：", error);
      return;
    }
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, imageUrl: null } : t)));
  };

  return (
    <main className="pix">
      <div className="wrap">
        <header className="head">
          <div className="title-en">TODO LIST</div>
          <h1 className="title-cn">待办手账</h1>
          <p className="subtitle">把今天要做的事，写成小贴纸贴上去</p>
          <div className="home-actions">
            {authLoading ? null : user ? (
              <LogoutButton />
            ) : (
              <>
                <Link href="/auth/login" className="btn">
                  <LogIn size={16} /> 登录
                </Link>
                <Link href="/auth/sign-up" className="btn btn-accent">
                  <UserPlus size={16} /> 注册
                </Link>
              </>
            )}
          </div>
        </header>

        <div className="add-row">
          <div className={`input-wrap ${recording ? "rec" : ""}`}>
            <input
              className="input"
              placeholder={
                recording
                  ? `🎤 录音中 ${recSeconds}s / 60s…`
                  : transcribing
                    ? "语音转写中…"
                    : user
                      ? "说点什么，或点 🎤 语音 / ✨ AI 解析…"
                      : "登录后才能添加…"
              }
              value={text}
              disabled={!user}
              ref={inputRef}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addTodo();
              }}
            />
            {user && (
              <button
                className={`mic-btn ${recording ? "rec" : ""} ${transcribing ? "busy" : ""}`}
                onClick={recording ? stopRecording : startRecording}
                disabled={authLoading || transcribing || parsing}
                aria-label={recording ? "停止录音" : "语音输入"}
                title={recording ? `录音中 ${recSeconds}s，点击停止` : "点击语音输入"}
              >
                {transcribing ? (
                  <Loader2 size={18} className="spin" />
                ) : recording ? (
                  <Square size={18} fill="currentColor" />
                ) : (
                  <Mic size={18} />
                )}
              </button>
            )}
          </div>
          <div className="add-btns">
            <button
              className="btn btn-pill btn-ai"
              onClick={() => aiParse()}
              disabled={authLoading || parsing || recording || transcribing}
            >
              {parsing ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Sparkles size={16} />
              )}
              {parsing ? "解析中…" : "AI 解析"}
            </button>
            <button
              className="btn btn-pill"
              onClick={addTodo}
              disabled={authLoading || recording || transcribing}
            >
              <Plus size={16} /> 直接添加
            </button>
          </div>
        </div>

        <div className="meta">
          <span className="badge">
            <ListTodo size={14} /> 剩 {remaining} 条
          </span>
        </div>

        <div className="list">
          {todosLoading ? (
            <div className="empty">
              <StickyNote size={28} />
              <span>正在加载你的待办…</span>
            </div>
          ) : todos.length === 0 ? (
            <div className="empty">
              <StickyNote size={28} />
              <span>暂无待办，写一条贴上去吧</span>
            </div>
          ) : (
            todos.map((t, i) => (
              <div
                key={t.id}
                className="card"
                style={{ background: CARD_COLORS[i % CARD_COLORS.length] }}
              >
                <div className="card-row">
                  <button
                    className={`check ${t.done ? "done" : ""}`}
                    onClick={() => toggleDone(t.id)}
                    aria-label={t.done ? "标记为未完成" : "标记为已完成"}
                  >
                    {t.done && <Check size={16} color="#FAF6EF" />}
                  </button>

                  <div className="card-main">
                    {editingId === t.id ? (
                      <input
                        className="edit-input"
                        value={editText}
                        autoFocus
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit();
                          if (e.key === "Escape") cancelEdit();
                        }}
                      />
                    ) : (
                      <div className={`todo-text ${t.done ? "done" : ""}`}>
                        {t.text}
                      </div>
                    )}

                    {(t.due || t.priority) && (
                      <div className="tags">
                        {t.priority && (
                          <span className={`tag tag-${t.priority}`}>{t.priority}</span>
                        )}
                        {t.due && (
                          <span className="tag tag-due">⏰ {fmtDue(t.due)}</span>
                        )}
                      </div>
                    )}

                    {t.imageUrl ? (
                      <div className="img-wrap">
                        <TodoImage path={t.imageUrl} />
                        <button
                          className="img-remove"
                          onClick={() => removeImage(t.id)}
                          aria-label="移除图片"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : null}

                    <div className="card-actions">
                      {editingId === t.id ? (
                        <>
                          <button
                            className="icon-btn ok"
                            onClick={saveEdit}
                            aria-label="保存"
                          >
                            <Check size={16} />
                          </button>
                          <button
                            className="icon-btn"
                            onClick={cancelEdit}
                            aria-label="取消"
                          >
                            <X size={16} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="icon-btn"
                            onClick={() => startEdit(t)}
                            aria-label="编辑"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="icon-btn"
                            onClick={() => {
                              uploadTodoRef.current = t.id;
                              fileInputRef.current?.click();
                            }}
                            disabled={uploadingId === t.id}
                            aria-label={t.imageUrl ? "更换配图" : "上传配图"}
                          >
                            {uploadingId === t.id ? (
                              <Loader2 size={16} className="spin" />
                            ) : (
                              <ImagePlus size={16} />
                            )}
                          </button>
                          <button
                            className="icon-btn danger"
                            onClick={() => removeTodo(t.id)}
                            aria-label="删除"
                          >
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <p className="foot">
          {user ? "开始计划点什么吧" : "登录后制定Todo"}
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            const id = uploadTodoRef.current;
            if (file && id) uploadImage(id, file);
            e.target.value = "";
          }}
        />
      </div>
    </main>
  );
}
