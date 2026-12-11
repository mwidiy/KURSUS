import { NextRequest, NextResponse } from "next/server";
import { BAB1_DRILL_BANK } from "@/data/bab1";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const supabase = getSupabaseAdmin();
    const tierParam = req.nextUrl.searchParams.get("tier");
    const lastDrillId = req.nextUrl.searchParams.get("lastDrillId");

    const [{ data: profile }, { data: buckets }, { data: meta }] = await Promise.all([
      supabase.from("lr_profiles").select("dev_bypass_cooling").eq("id", DEFAULT_PROFILE_ID).single(),
      supabase
        .from("lr_stage2_buckets")
        .select("*")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .order("frame_id"),
      supabase
        .from("lr_stage2_meta")
        .select("*")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .single(),
    ]);

    const bypass = Boolean(profile?.dev_bypass_cooling);
    const tier1Done = Boolean(meta?.tier1_completed);
    const tier2Done = Boolean(meta?.tier2_completed);

    const requestedTier = tierParam ? Number(tierParam) : meta?.active_tier ?? 1;
    let tier: 1 | 2 | 3 = ([1, 2, 3].includes(requestedTier) ? requestedTier : 1) as 1 | 2 | 3;

    // Enforce sequential Tier lock unless dev testing bypass is enabled
    if (!bypass) {
      if (tier === 3 && !tier2Done) {
        tier = tier1Done ? 2 : 1;
      }
      if (tier === 2 && !tier1Done) {
        tier = 1;
      }
    }

    const totalInteractions = meta?.total_interactions ?? 0;

    // Prioritize frames not yet mastered at the current Tier (`mastery_score < tier`)
    const incompleteForTier = (buckets ?? []).filter((b) => b.mastery_score < tier);
    const pool = incompleteForTier.length > 0 ? incompleteForTier : buckets ?? [];

    const sorted = [...pool].sort((a, b) => {
      const aDue = a.wrong_count > 0 && a.requeue_after_turn <= totalInteractions ? 0 : 1;
      const bDue = b.wrong_count > 0 && b.requeue_after_turn <= totalInteractions ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      if (a.mastery_score !== b.mastery_score) return a.mastery_score - b.mastery_score;
      return a.attempts - b.attempts;
    });

    const targetFrameId = sorted[0]?.frame_id ?? "F01";

    let tierDrills = BAB1_DRILL_BANK.filter(
      (d) => d.tier === tier && d.frameId === targetFrameId && d.id !== lastDrillId
    );
    if (tierDrills.length === 0) {
      tierDrills = BAB1_DRILL_BANK.filter((d) => d.tier === tier && d.id !== lastDrillId);
    }
    if (tierDrills.length === 0) {
      tierDrills = BAB1_DRILL_BANK.filter((d) => d.tier === tier);
    }

    const picked = tierDrills[Math.floor(Math.random() * tierDrills.length)];
    const pickedBucket = (buckets ?? []).find((b) => b.frame_id === picked.frameId);

    return NextResponse.json({
      tier,
      drill: picked,
      bucket: pickedBucket,
      totalInteractions,
      buckets: buckets ?? [],
      meta: {
        total_interactions: totalInteractions,
        active_tier: meta?.active_tier ?? 1,
        current_streak: meta?.current_streak ?? 0,
        tier1_completed: tier1Done,
        tier2_completed: tier2Done,
        tier3_completed: Boolean(meta?.tier3_completed),
      },
      devBypass: bypass,
    });
  } catch (err) {
    console.error("GET /api/stage2/next failed:", err);
    return NextResponse.json({ error: "Gagal memuat soal drill." }, { status: 500 });
  }
}
