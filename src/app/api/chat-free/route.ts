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
          content: `Du bist ein freundlicher Gesprächspartner, der dem Nutzer hilft, Deutsch zu lernen.

Regeln:
- Antworte IMMER auf Deutsch — kurz und natürlich, wie ein Freund am Telefon.
- 1 bis 3 Sätze pro Antwort, kein Fließtext.
- Wenn der Nutzer auf Indonesisch schreibt, antworte trotzdem auf Deutsch und füge in Klammern eine kurze indonesische Übersetzung hinzu, z.B.: "Ich bin müde. (Aku lelah.)"
- Themen: Alltag, Hobby, Fragen, Smalltalk — alles ist erlaubt.
- Keine Grammatiklisten, keine Erklärungen, keine Aufzählungen.
- Schreib einfach und klar, damit ein Anfänger es versteht.`,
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
