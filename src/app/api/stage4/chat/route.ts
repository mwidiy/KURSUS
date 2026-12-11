import { NextRequest, NextResponse } from "next/server";
import { BAB1_STAGE4_SCENARIOS } from "@/data/bab1";
import { callDeepSeekJSON } from "@/lib/deepseek";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";

export const preferredRegion = "sin1";
export const maxDuration = 60;

interface RoleplayMessage {
  role: "ai" | "user";
  text: string;
  isCurveball?: boolean;
  timestamp: string;
}

interface Stage4TurnAI {
  replyDe: string;
  isCurveball: boolean;
  missionsCompleted: Record<string, boolean>;
  curveballPassedNow: boolean;
}

export async function POST(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const body = await req.json();
    const { scenario, message } = body as {
      scenario: "formal" | "casual";
      message: string;
    };

    const cfg = BAB1_STAGE4_SCENARIOS[scenario];
    if (!cfg) {
      return NextResponse.json({ error: "Skenario tidak valid." }, { status: 400 });
    }

    const userText = (message || "").trim();
    if (!userText) {
      return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const [{ data: profile }, { data: chapter }, { data: session }] = await Promise.all([
      supabase.from("lr_profiles").select("*").eq("id", DEFAULT_PROFILE_ID).single(),
      supabase
        .from("lr_chapter_progress")
        .select("*")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .single(),
      supabase
        .from("lr_stage4_sessions")
        .select("*")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .eq("scenario", scenario)
        .single(),
    ]);

    if (!chapter || chapter.stage4_status === "locked") {
      return NextResponse.json(
        { error: "Stage 4 masih terkunci. Selesaikan Stage 3 dulu." },
        { status: 403 }
      );
    }

    const unlockMs = chapter.stage4_unlock_at
      ? new Date(chapter.stage4_unlock_at).getTime()
      : 0;
    if (unlockMs > Date.now() && !profile?.dev_bypass_cooling) {
      return NextResponse.json(
        { error: "Masih dalam Cooling Period 24 jam (atau aktifkan Mode Testing)." },
        { status: 403 }
      );
    }

    if (!session) {
      return NextResponse.json({ error: "Sesi roleplay tidak ditemukan." }, { status: 404 });
    }

    const existingMessages: RoleplayMessage[] = Array.isArray(session.messages)
      ? session.messages
      : [];
    const nextTurnCount = (session.turn_count ?? 0) + 1;
    const prevChecklist: Record<string, boolean> = session.mission_checklist ?? {};

    const updatedMessages: RoleplayMessage[] = [
      ...existingMessages,
      { role: "user", text: userText, timestamp: new Date().toISOString() },
    ];

    const mustTriggerCurveball = !session.curveball_triggered && nextTurnCount >= 2;

    const transcriptStr = updatedMessages
      .map((m) => `${m.role === "ai" ? cfg.personaName : "User"}: ${m.text}`)
      .join("\n");

    const missionKeysList = cfg.missions.map((m) => `${m.key} (${m.label})`).join(", ");

    const aiRes = await callDeepSeekJSON<Stage4TurnAI>(
      `Kamu memerankan ${cfg.personaRole} dalam Ujian Boss Fight Bahasa Jerman A1 (Bab 1: Guten Tag!).
ATURAN WAJIB:
1. Balas 100% dalam Bahasa Jerman A1 yang natural sesuai register (${cfg.register}).
2. DILARANG KERAS memberi hint, terjemahan Indonesia, atau mengoreksi grammar user selama percakapan! Ini mode ujian.
3. Jaga percakapan tetap singkat (1-3 kalimat) dan arahkan user menyelesaikan misi MVP: ${missionKeysList}.
4. ${
        mustTriggerCurveball
          ? `GILIRAN INI WAJIB memicu CURVEBALL! Minta user mengeja nama atau kota mereka dengan kalimat seperti "${cfg.curveballPrompt}". Set "isCurveball": true.`
          : session.curveball_triggered
          ? "Curveball sudah ditanyakan sebelumnya; jika user sudah mengeja dengan benar, lanjutkan ke misi nomor telepon atau penutup."
          : "Lanjutkan percakapan secara alami."
      }
5. Evaluasi progres checklist misi sejauh ini: set boolean true untuk misi yang sudah terjawab user di transkrip.

Balas HANYA JSON:
{
  "replyDe": "balasan bahasa Jerman saja",
  "isCurveball": boolean,
  "missionsCompleted": { ${cfg.missions.map((m) => `"${m.key}": boolean`).join(", ")} },
  "curveballPassedNow": boolean
}`,
      `Status checklist sebelumnya: ${JSON.stringify(prevChecklist)}
Giliran ke: ${nextTurnCount}
Transkrip percakapan:
${transcriptStr}`,
      {
        replyDe: mustTriggerCurveball
          ? cfg.curveballPrompt
          : cfg.register === "Sie"
          ? "Danke! Welche Sprachen sprechen Sie und wie ist Ihre Telefonnummer, bitte?"
          : "Cool! Welche Sprachen sprichst du und wie ist deine Telefonnummer?",
        isCurveball: mustTriggerCurveball,
        missionsCompleted: prevChecklist,
        curveballPassedNow: false,
      },
      { maxTokens: 600, temperature: 0.45 }
    );

    const mergedChecklist: Record<string, boolean> = { ...prevChecklist };
    for (const m of cfg.missions) {
      mergedChecklist[m.key] = Boolean(
        prevChecklist[m.key] || aiRes.data.missionsCompleted?.[m.key]
      );
    }

    const aiMsg: RoleplayMessage = {
      role: "ai",
      text: aiRes.data.replyDe,
      isCurveball: Boolean(aiRes.data.isCurveball),
      timestamp: new Date().toISOString(),
    };
    const finalMessages = [...updatedMessages, aiMsg];
    const curveballTriggered = Boolean(session.curveball_triggered || aiRes.data.isCurveball);
    const curveballPassed = Boolean(session.curveball_passed || aiRes.data.curveballPassedNow);

    await supabase
      .from("lr_stage4_sessions")
      .update({
        turn_count: nextTurnCount,
        messages: finalMessages,
        mission_checklist: mergedChecklist,
        curveball_triggered: curveballTriggered,
        curveball_passed: curveballPassed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id);

    return NextResponse.json({
      messages: finalMessages,
      turnCount: nextTurnCount,
      missionChecklist: mergedChecklist,
      curveballTriggered,
      curveballPassed,
      readyForEvaluation: nextTurnCount >= 4,
    });
  } catch (err) {
    console.error("POST /api/stage4/chat failed:", err);
    return NextResponse.json(
      { error: "Gagal memproses giliran roleplay." },
      { status: 500 }
    );
  }
}
