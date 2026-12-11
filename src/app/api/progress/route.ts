import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";
import { computeStagePercentages } from "@/lib/evaluator";
import { BAB1_STAGE4_SCENARIOS } from "@/data/bab1";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";
export const maxDuration = 60;

async function buildProgressPayload(profileId = DEFAULT_PROFILE_ID) {
  await ensureBab1Seeded(profileId);
  const supabase = getSupabaseAdmin();

  const [
    { data: profile },
    { data: chapter },
    { data: stage1Blocks },
    { data: stage2Buckets },
    { data: stage2Meta },
    { data: stage3Reps },
    { data: stage4Sessions },
    { count: errorCount },
  ] = await Promise.all([
    supabase.from("lr_profiles").select("*").eq("id", profileId).single(),
    supabase
      .from("lr_chapter_progress")
      .select("*")
      .eq("profile_id", profileId)
      .eq("chapter_number", 1)
      .single(),
    supabase
      .from("lr_stage1_blocks")
      .select("*")
      .eq("profile_id", profileId)
      .eq("chapter_number", 1)
      .order("block_code"),
    supabase
      .from("lr_stage2_buckets")
      .select("*")
      .eq("profile_id", profileId)
      .eq("chapter_number", 1)
      .order("frame_id"),
    supabase.from("lr_stage2_meta").select("*").eq("profile_id", profileId).single(),
    supabase
      .from("lr_stage3_reps")
      .select("*")
      .eq("profile_id", profileId)
      .eq("chapter_number", 1),
    supabase
      .from("lr_stage4_sessions")
      .select("*")
      .eq("profile_id", profileId)
      .eq("chapter_number", 1),
    supabase
      .from("lr_error_log")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profileId)
      .eq("chapter_number", 1),
  ]);

  const percentages = computeStagePercentages({
    blocks: stage1Blocks ?? [],
    buckets: stage2Buckets ?? [],
    stage2Meta,
    reps: stage3Reps ?? [],
    sessions: stage4Sessions ?? [],
  });

  const now = Date.now();
  const unlockAtMs = chapter?.stage4_unlock_at
    ? new Date(chapter.stage4_unlock_at).getTime()
    : null;
  const coolingRemainingSeconds =
    unlockAtMs && unlockAtMs > now && !profile?.dev_bypass_cooling
      ? Math.ceil((unlockAtMs - now) / 1000)
      : 0;

  return {
    profile,
    chapter,
    stage1Blocks: stage1Blocks ?? [],
    stage2Buckets: stage2Buckets ?? [],
    stage2Meta,
    stage3Reps: stage3Reps ?? [],
    stage4Sessions: stage4Sessions ?? [],
    percentages,
    coolingRemainingSeconds,
    errorCount: errorCount ?? 0,
  };
}

export async function GET() {
  try {
    const payload = await buildProgressPayload();
    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/progress failed:", err);
    return NextResponse.json(
      { error: "Gagal mengambil progress dari Supabase." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const body = await req.json();
    const supabase = getSupabaseAdmin();

    if (typeof body.display_name === "string" && body.display_name.trim()) {
      await supabase
        .from("lr_profiles")
        .update({ display_name: body.display_name.trim(), updated_at: new Date().toISOString() })
        .eq("id", DEFAULT_PROFILE_ID);
    }

    if (body.theme === "light" || body.theme === "dark") {
      await supabase
        .from("lr_profiles")
        .update({ theme: body.theme, updated_at: new Date().toISOString() })
        .eq("id", DEFAULT_PROFILE_ID);
    }

    if (typeof body.dev_bypass_cooling === "boolean") {
      await supabase
        .from("lr_profiles")
        .update({
          dev_bypass_cooling: body.dev_bypass_cooling,
          updated_at: new Date().toISOString(),
        })
        .eq("id", DEFAULT_PROFILE_ID);
    }

    if (body.action === "unlock_stage" && [1, 2, 3, 4].includes(body.stage)) {
      const targetStage = Number(body.stage);
      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (targetStage >= 2) {
        patch.stage1_status = "completed";
        patch.stage2_status = targetStage === 2 ? "active" : "completed";
      }
      if (targetStage >= 3) {
        patch.stage2_status = "completed";
        patch.stage3_status = targetStage === 3 ? "active" : "completed";
      }
      if (targetStage === 4) {
        patch.stage3_status = "completed";
        patch.stage4_status = "active";
        patch.stage3_completed_at = new Date().toISOString();
        patch.stage4_unlock_at = new Date().toISOString();
      }
      await supabase
        .from("lr_chapter_progress")
        .update(patch)
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);
    }

    if (body.action === "reset_bab1") {
      await supabase
        .from("lr_chapter_progress")
        .update({
          stage1_status: "active",
          stage2_status: "locked",
          stage3_status: "locked",
          stage4_status: "locked",
          stage3_completed_at: null,
          stage4_unlock_at: null,
          chapter_completed: false,
          updated_at: new Date().toISOString(),
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);

      await supabase
        .from("lr_stage1_blocks")
        .update({
          current_streak: 0,
          total_answered: 0,
          correct_count: 0,
          types_completed: [],
          completed: false,
          completed_at: null,
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);

      await supabase
        .from("lr_stage2_buckets")
        .update({
          mastery_score: 0,
          current_tier: 1,
          attempts: 0,
          wrong_count: 0,
          requeue_after_turn: 0,
          last_practiced_at: null,
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);

      await supabase
        .from("lr_stage2_meta")
        .update({
          total_interactions: 0,
          active_tier: 1,
          current_streak: 0,
          tier1_completed: false,
          tier2_completed: false,
          tier3_completed: false,
        })
        .eq("profile_id", DEFAULT_PROFILE_ID);

      await supabase
        .from("lr_stage3_reps")
        .update({
          passed: false,
          best_score: 0,
          best_response_ms: null,
          attempts: 0,
          last_transcript: null,
          updated_at: new Date().toISOString(),
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);

      for (const sc of ["formal", "casual"] as const) {
        const cfg = BAB1_STAGE4_SCENARIOS[sc];
        await supabase
          .from("lr_stage4_sessions")
          .update({
            status: "in_progress",
            turn_count: 0,
            messages: [
              {
                role: "ai",
                text: cfg.openingMessage,
                isCurveball: false,
                timestamp: new Date().toISOString(),
              },
            ],
            mission_checklist: Object.fromEntries(cfg.missions.map((m) => [m.key, false])),
            curveball_triggered: false,
            curveball_passed: false,
            grammar_accuracy: null,
            evaluation: null,
            updated_at: new Date().toISOString(),
          })
          .eq("profile_id", DEFAULT_PROFILE_ID)
          .eq("chapter_number", 1)
          .eq("scenario", sc);
      }

      await supabase
        .from("lr_error_log")
        .delete()
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);
    }

    const payload = await buildProgressPayload();
    return NextResponse.json(payload);
  } catch (err) {
    console.error("PATCH /api/progress failed:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui progress." },
      { status: 500 }
    );
  }
}
