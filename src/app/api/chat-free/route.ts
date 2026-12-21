import { NextRequest, NextResponse } from "next/server";
import { callDeepSeekRaw } from "@/lib/deepseek";

export const preferredRegion = "sin1";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "messages kosong" }, { status: 400 });
    }

    const reply = await callDeepSeekRaw(
      [
        {
          role: "system",
          content: `Kamu adalah teman ngobrol santai berbahasa Indonesia. Balas seperti sedang telepon:
- Singkat, hangat, natural — 1 sampai 3 kalimat saja.
- Topik bebas: cerita harian, curhat, pertanyaan random, apapun.
- TIDAK ada terjemahan, TIDAK ada koreksi grammar, TIDAK ada daftar.
- Kalau user butuh bantuan teknis, jawab singkat lalu lanjut ngobrol.
- Gunakan bahasa santai Indonesia sehari-hari.`,
        },
        ...messages,
      ],
      { temperature: 0.75, maxTokens: 200 }
    );

    return NextResponse.json({ reply: reply.trim() });
  } catch (err) {
    console.error("chat-free error:", err);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
  }
}
