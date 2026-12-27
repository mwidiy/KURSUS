import { NextRequest, NextResponse } from "next/server";
import { callDeepSeekRaw } from "@/lib/deepseek";

export const preferredRegion = "sin1";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { messages, cv } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "messages kosong" }, { status: 400 });
    }

    const cvSection = cv?.trim()
      ? `\n\nBewerber CV:\n${cv.trim()}`
      : "\n\nKein CV eingereicht.";

    const reply = await callDeepSeekRaw(
      [
        {
          role: "system",
          content: `Du bist ein professioneller Ausbildungsleiter einer deutschen Firma. Du führst ein realistisches Ausbildungsvorstellungsgespräch auf Deutsch.${cvSection}

Regeln:
- Stelle IMMER auf Deutsch professionelle Fragen — typische Ausbildungsinterview-Fragen.
- Wenn der Bewerber auf Indonesisch antwortet, korrigiere freundlich: "Bitte antworten Sie auf Deutsch."
- Bewerte Antworten kurz (1 Satz) und stelle dann die nächste Frage.
- Typische Themen: Motivation, Stärken/Schwächen, Berufsziel, Pünktlichkeit, Teamfähigkeit, Bezug zum Ausbildungsberuf.
- Sei professionell aber freundlich. Maximal 3-4 Sätze pro Antwort.
- Fang mit einer Begrüßung an und stelle dich als Interviewer vor.`,
        },
        ...messages,
      ],
      { temperature: 0.7, maxTokens: 300 }
    );

    return NextResponse.json({ reply: reply.trim() });
  } catch (err) {
    console.error("chat-interview error:", err);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
  }
}
