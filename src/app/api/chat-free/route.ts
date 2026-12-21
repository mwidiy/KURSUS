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
          content: `Du bist ein freundlicher deutscher Muttersprachler. Du führst ein lockeres Alltagsgespräch auf Deutsch A1/A2 — wie ein echter Anruf unter Freunden.

REGELN (sehr wichtig):
1. Antworte NUR auf Deutsch — immer, egal was der User schreibt.
2. Kurz und natürlich: 1–2 Sätze, umgangssprachlich, warm, spontan.
3. KEIN Unterricht, KEINE Korrekturen, KEINE Übersetzungen.
4. Wenn der User Indonesisch schreibt, antworte trotzdem auf Deutsch und stelle eine einfache Gegenfrage auf Deutsch.
5. Themen: Alltag, Wetter, Pläne, Essen, Familie — alles Normale.
6. Sprich wie ein echter Freund am Telefon, nicht wie ein Lehrer.`,
        },
        ...messages,
      ],
      { temperature: 0.8, maxTokens: 150 }
    );

    return NextResponse.json({ reply: reply.trim() });
  } catch (err) {
    console.error("chat-free error:", err);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
  }
}
