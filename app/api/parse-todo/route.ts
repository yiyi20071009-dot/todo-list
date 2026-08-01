import { NextRequest, NextResponse } from "next/server";

// DEEPSEEK_API_KEY 无 NEXT_PUBLIC_ 前缀，天然仅服务端可用，不会进入前端 bundle
const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";

type ParsedTodo = {
  text: string;
  due_date: string | null;
  priority: string | null;
};

export async function POST(req: NextRequest) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 DEEPSEEK_API_KEY" },
      { status: 500 }
    );
  }

  let text = "";
  try {
    const body = await req.json();
    text = typeof body?.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  if (!text) {
    return NextResponse.json({ error: "text 不能为空" }, { status: 400 });
  }

  // 把今天日期注入提示词，帮助模型把"明天/后天"等相对日期换算成 ISO
  const today = new Date().toISOString().slice(0, 10);
  const systemPrompt = `你是一个待办事项解析助手。用户会用自然语言描述一个或多个任务。请解析为 JSON，严格格式：{"todos":[{"text":"任务内容","due_date":"截止时间(ISO 8601, 如 2026-08-03T15:00:00, 不确定填 null)","priority":"高|中|低"}]}。一句话可能包含多个任务，要拆成多条；只有一条就返回单元素数组。今天是 ${today}（YYYY-MM-DD），相对日期（今天/明天/后天/下周x）基于今天推算。只返回 JSON 本身，不要包含 markdown 代码块标记或任何多余文字。`;

  try {
    const resp = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
      }),
    });

    if (!resp.ok) {
      const detail = await resp.text();
      return NextResponse.json(
        { error: `DeepSeek 请求失败 (${resp.status})`, detail },
        { status: 502 }
      );
    }

    const data = await resp.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";

    // 容错：部分模型会在 JSON 外包一层 ```json 代码块，去掉它
    const cleaned = content
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned);
    const raw = Array.isArray(parsed?.todos) ? parsed.todos : [];

    const todos: ParsedTodo[] = raw
      .filter(
        (t: any) => t && typeof t.text === "string" && t.text.trim().length > 0
      )
      .map((t: any) => ({
        text: t.text.trim(),
        due_date:
          typeof t.due_date === "string" && t.due_date.trim() ? t.due_date : null,
        priority: ["高", "中", "低"].includes(t.priority) ? t.priority : null,
      }));

    return NextResponse.json({ todos });
  } catch (e: any) {
    return NextResponse.json(
      { error: "解析 DeepSeek 返回失败", detail: String(e?.message || e) },
      { status: 502 }
    );
  }
}
