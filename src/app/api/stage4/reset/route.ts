import { NextRequest, NextResponse } from "next/server";
import { BAB1_STAGE4_SCENARIOS } from "@/data/bab1";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";

export const preferredRegion = "sin1";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const { scenario } = (await req.json()) as { scenario: "formal" | "casual" };
    const cfg = BAB1_STAGE4_SCENARIOS[scenario];
    if (!cfg) {
      return NextResponse.json({ error: "Skenario tidak valid." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const initialMessages = [
      {
        role: "ai",
        text: cfg.openingMessage,
        isCurveball: false,
        timestamp: new Date().toISOString(),
      },
    ];
    const initialChecklist = Object.fromEntries(cfg.missions.map((m) => [m.key, false]));

    await supabase
      .from("lr_stage4_sessions")
      .update({
        status: "in_progress",
        turn_count: 0,
        messages: initialMessages,
        mission_checklist: initialChecklist,
        curveball_triggered: false,
        curveball_passed: false,
        grammar_accuracy: null,
        evaluation: null,
        updated_at: new Date().toISOString(),
      })
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1)
      .eq("scenario", scenario);

    return NextResponse.json({
      messages: initialMessages,
      missionChecklist: initialChecklist,
      turnCount: 0,
    });
  } catch (err) {
    console.error("POST /api/stage4/reset failed:", err);
    return NextResponse.json({ error: "Gagal mereset sesi roleplay." }, { status: 500 });
  }
}
