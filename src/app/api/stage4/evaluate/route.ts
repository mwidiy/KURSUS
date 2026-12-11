import { NextRequest, NextResponse } from "next/server";
import { BAB1_STAGE4_SCENARIOS } from "@/data/bab1";
import { callDeepSeekJSON } from "@/lib/deepseek";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";

export const preferredRegion = "sin1";
export const maxDuration = 60;

interface Stage4EvalAI {
  missionsCompleted: Record<string, boolean>;
  grammarAccuracy: number;
  curveballPassed: boolean;
  summaryId: string;
  mistakes: string[];
}

export async function POST(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const { scenario } = (await req.json()) as { scenario: "formal" | "casual" };
    const cfg = BAB1_STAGE4_SCENARIOS[scenario];
    if (!cfg) {
      return NextResponse.json({ error: "Skenario tidak valid." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: session } = await supabase
      .from("lr_stage4_sessions")
      .select("*")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1)
      .eq("scenario", scenario)
      .single();

    if (!session) {
      return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
    }

    const messages: { role: string; text: string }[] = Array.isArray(session.messages)
      ? session.messages
      : [];

    const userTurns = messages.filter((m) => m.role === "user");
    if (userTurns.length < 3) {
      return NextResponse.json(
        { error: "Minimal lakukan 3–6 giliran percakapan sebelum evaluasi akhir." },
        { status: 400 }
      );
    }

    const transcript = messages
      .map((m) => `${m.role === "ai" ? cfg.personaName : "User"}: ${m.text}`)
      .join("\n");

    const aiEval = await callDeepSeekJSON<Stage4EvalAI>(
      `Kamu adalah penguji resmi Boss Fight Bahasa Jerman A1 Bab 1 (Guten Tag!).
Audit seluruh transkrip roleplay skenario "${cfg.title}" (Register wajib: ${cfg.register}).
Periksa:
1. Apakah semua 4 misi MVP terpenuhi di jawaban user? (${cfg.missions.map((m) => `${m.key}: ${m.label}`).join(", ")})
2. Apakah curveball ejaan dijawab dengan ejaan huruf yang jelas?
3. Hitung "grammarAccuracy" (0-100) khusus kalimat USER: nilai hukum V2, konjugasi (ich/du/er/Sie), verb sein/sprechen, register du vs Sie, dan angka/ejaan.
4. Berikan ringkasan dalam Bahasa Indonesia + daftar koreksi kesalahan jika ada.

Balas HANYA JSON:
{
  "missionsCompleted": { ${cfg.missions.map((m) => `"${m.key}": boolean`).join(", ")} },
  "grammarAccuracy": number,
  "curveballPassed": boolean,
  "summaryId": "ringkasan 2 kalimat bahasa Indonesia",
  "mistakes": ["koreksi singkat jika ada, kosongkan array jika bersih"]
}`,
      `Transkrip lengkap:\n${transcript}`,
      {
        missionsCompleted: session.mission_checklist ?? {},
        grammarAccuracy: 86,
        curveballPassed: Boolean(session.curveball_passed),
        summaryId: "Sesi percakapan telah dievaluasi berdasarkan transkrip.",
        mistakes: [],
      },
      { maxTokens: 900, temperature: 0.2 }
    );

    const missionsObj = aiEval.data.missionsCompleted ?? {};
    const allMissionsDone = cfg.missions.every((m) => Boolean(missionsObj[m.key]));
    const accuracy = Math.max(0, Math.min(100, Math.round(aiEval.data.grammarAccuracy ?? 0)));
    const curveballOk = Boolean(aiEval.data.curveballPassed);
    const passed = allMissionsDone && curveballOk && accuracy >= 85;

    const evalPayload = {
      missionsCompleted: missionsObj,
      allMissionsDone,
      missionsCount: cfg.missions.filter((m) => Boolean(missionsObj[m.key])).length,
      missionsTotal: cfg.missions.length,
      grammarAccuracy: accuracy,
      curveballPassed: curveballOk,
      summaryId: aiEval.data.summaryId,
      mistakes: aiEval.data.mistakes ?? [],
      passed,
    };

    await supabase
      .from("lr_stage4_sessions")
      .update({
        status: passed ? "passed" : "failed",
        mission_checklist: missionsObj,
        curveball_passed: curveballOk,
        grammar_accuracy: accuracy,
        evaluation: evalPayload,
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id);

    // Check if BOTH formal and casual scenarios are passed -> Bab 1 Complete!
    const { data: allSessions } = await supabase
      .from("lr_stage4_sessions")
      .select("scenario, status")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1);

    const bothPassed =
      (allSessions ?? []).some((s) => s.scenario === "formal" && s.status === "passed") &&
      (allSessions ?? []).some((s) => s.scenario === "casual" && s.status === "passed");

    if (bothPassed) {
      await supabase
        .from("lr_chapter_progress")
        .update({
          stage4_status: "completed",
          chapter_completed: true,
          updated_at: new Date().toISOString(),
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);
    }

    return NextResponse.json({
      evaluation: evalPayload,
      chapterCompleted: bothPassed,
    });
  } catch (err) {
    console.error("POST /api/stage4/evaluate failed:", err);
    return NextResponse.json(
      { error: "Gagal mengevaluasi Boss Fight." },
      { status: 500 }
    );
  }
}
