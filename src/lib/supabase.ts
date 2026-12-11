import { createClient } from "@supabase/supabase-js";
import { BAB1_CORE_FRAMES, BAB1_MINI_DICTATION, BAB1_STAGE4_SCENARIOS } from "@/data/bab1";

export const DEFAULT_PROFILE_ID = "00000000-0000-4000-8000-000000000001";

const seededProfiles = new Set<string>();

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing Supabase environment variables in .env.local");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function ensureBab1Seeded(profileId = DEFAULT_PROFILE_ID) {
  if (seededProfiles.has(profileId)) return;

  const supabase = getSupabaseAdmin();

  // Fast-path: check if chapter 1 row already exists (1 query instead of 7)
  const { data: fastChapter } = await supabase
    .from("lr_chapter_progress")
    .select("id")
    .eq("profile_id", profileId)
    .eq("chapter_number", 1)
    .maybeSingle();

  if (fastChapter) {
    seededProfiles.add(profileId);
    return;
  }

  // 1. Ensure profile exists
  const { data: existingProfile } = await supabase
    .from("lr_profiles")
    .select("*")
    .eq("id", profileId)
    .maybeSingle();

  if (!existingProfile) {
    await supabase.from("lr_profiles").upsert(
      {
        id: profileId,
        display_name: "Basong",
        theme: "light",
        dev_bypass_cooling: false,
      },
      { onConflict: "id" }
    );
  }

  // 2. Ensure chapter 1 progress exists
  const { data: existingChapter } = await supabase
    .from("lr_chapter_progress")
    .select("*")
    .eq("profile_id", profileId)
    .eq("chapter_number", 1)
    .maybeSingle();

  if (!existingChapter) {
    await supabase.from("lr_chapter_progress").upsert(
      {
        profile_id: profileId,
        chapter_number: 1,
        stage1_status: "active",
        stage2_status: "locked",
        stage3_status: "locked",
        stage4_status: "locked",
        chapter_completed: false,
      },
      { onConflict: "profile_id,chapter_number" }
    );
  }

  // 3. Ensure Stage 1 blocks (1A, 1B, 1C)
  const { data: existingBlocks } = await supabase
    .from("lr_stage1_blocks")
    .select("block_code")
    .eq("profile_id", profileId)
    .eq("chapter_number", 1);

  const haveBlocks = new Set((existingBlocks ?? []).map((b) => b.block_code));
  const missingBlocks = (["1A", "1B", "1C"] as const)
    .filter((code) => !haveBlocks.has(code))
    .map((code) => ({
      profile_id: profileId,
      chapter_number: 1,
      block_code: code,
      current_streak: 0,
      total_answered: 0,
      correct_count: 0,
      types_completed: [],
      completed: false,
    }));

  if (missingBlocks.length > 0) {
    await supabase
      .from("lr_stage1_blocks")
      .upsert(missingBlocks, { onConflict: "profile_id,chapter_number,block_code" });
  }

  // 4. Ensure Stage 2 buckets (F01..F12) & meta
  const { data: existingBuckets } = await supabase
    .from("lr_stage2_buckets")
    .select("frame_id")
    .eq("profile_id", profileId)
    .eq("chapter_number", 1);

  const haveFrames = new Set((existingBuckets ?? []).map((b) => b.frame_id));
  const missingBuckets = BAB1_CORE_FRAMES.filter((f) => !haveFrames.has(f.id)).map((f) => ({
    profile_id: profileId,
    chapter_number: 1,
    frame_id: f.id,
    mastery_score: 0,
    current_tier: 1,
    attempts: 0,
    wrong_count: 0,
    requeue_after_turn: 0,
  }));

  if (missingBuckets.length > 0) {
    await supabase
      .from("lr_stage2_buckets")
      .upsert(missingBuckets, { onConflict: "profile_id,chapter_number,frame_id" });
  }

  const { data: existingMeta } = await supabase
    .from("lr_stage2_meta")
    .select("*")
    .eq("profile_id", profileId)
    .maybeSingle();

  if (!existingMeta) {
    await supabase.from("lr_stage2_meta").upsert(
      {
        profile_id: profileId,
        chapter_number: 1,
        total_interactions: 0,
        active_tier: 1,
        current_streak: 0,
        tier1_completed: false,
        tier2_completed: false,
        tier3_completed: false,
      },
      { onConflict: "profile_id" }
    );
  }

  // 5. Ensure Stage 3 reps (36 oral + 10 dictation = 46 rows)
  const { data: existingReps } = await supabase
    .from("lr_stage3_reps")
    .select("item_id, mode")
    .eq("profile_id", profileId)
    .eq("chapter_number", 1);

  const haveRepKeys = new Set((existingReps ?? []).map((r) => `${r.item_id}:${r.mode}`));
  const missingReps: {
    profile_id: string;
    chapter_number: number;
    item_id: string;
    mode: string;
    passed: boolean;
    best_score: number;
    attempts: number;
  }[] = [];

  const oralModes = ["shadow_text", "blind_shadow", "audio_trigger"] as const;
  for (const frame of BAB1_CORE_FRAMES) {
    for (const mode of oralModes) {
      if (!haveRepKeys.has(`${frame.id}:${mode}`)) {
        missingReps.push({
          profile_id: profileId,
          chapter_number: 1,
          item_id: frame.id,
          mode,
          passed: false,
          best_score: 0,
          attempts: 0,
        });
      }
    }
  }
  for (const dict of BAB1_MINI_DICTATION) {
    if (!haveRepKeys.has(`${dict.id}:dictation`)) {
      missingReps.push({
        profile_id: profileId,
        chapter_number: 1,
        item_id: dict.id,
        mode: "dictation",
        passed: false,
        best_score: 0,
        attempts: 0,
      });
    }
  }

  if (missingReps.length > 0) {
    await supabase
      .from("lr_stage3_reps")
      .upsert(missingReps, { onConflict: "profile_id,chapter_number,item_id,mode" });
  }

  // 6. Ensure Stage 4 scenarios (formal & casual)
  const { data: existingSessions } = await supabase
    .from("lr_stage4_sessions")
    .select("scenario")
    .eq("profile_id", profileId)
    .eq("chapter_number", 1);

  const haveScenarios = new Set((existingSessions ?? []).map((s) => s.scenario));
  const missingSessions = (["formal", "casual"] as const)
    .filter((sc) => !haveScenarios.has(sc))
    .map((sc) => {
      const cfg = BAB1_STAGE4_SCENARIOS[sc];
      return {
        profile_id: profileId,
        chapter_number: 1,
        scenario: sc,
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
      };
    });

  if (missingSessions.length > 0) {
    await supabase
      .from("lr_stage4_sessions")
      .upsert(missingSessions, { onConflict: "profile_id,chapter_number,scenario" });
  }

  seededProfiles.add(profileId);
}
