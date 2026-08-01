import { NextRequest, NextResponse } from "next/server";

// SILICONFLOW_API_KEY 无 NEXT_PUBLIC_ 前缀，天然仅服务端可用
const SILICONFLOW_URL =
  "https://api.siliconflow.cn/v1/audio/transcriptions";

export async function POST(req: NextRequest) {
  const apiKey = process.env.SILICONFLOW_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 SILICONFLOW_API_KEY" },
      { status: 500 }
    );
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get("file");

    if (!audioFile || !(audioFile instanceof File)) {
      return NextResponse.json(
        { error: "未收到音频文件" },
        { status: 400 }
      );
    }

    // 转发给硅基流动，multipart/form-data
    const sfFormData = new FormData();
    sfFormData.append("file", audioFile);
    sfFormData.append("model", "FunAudioLLM/SenseVoiceSmall");

    const resp = await fetch(SILICONFLOW_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: sfFormData,
    });

    if (!resp.ok) {
      const detail = await resp.text();
      return NextResponse.json(
        { error: `硅基流动请求失败 (${resp.status})`, detail },
        { status: 502 }
      );
    }

    const data = await resp.json();
    const text: string = data?.text ?? "";

    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json(
      { error: "语音转写失败", detail: String(e?.message || e) },
      { status: 502 }
    );
  }
}
