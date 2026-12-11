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

    const [{ data: buckets }, { data: meta }] = await Promise.all([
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

    const totalInteractions = meta?.total_interactions ?? 0;
    const requestedTier = tierParam ? Number(tierParam) : meta?.active_tier ?? 1;
    const tier = ([1, 2, 3].includes(requestedTier) ? requestedTier : 1) as 1 | 2 | 3;

    const incompleteBuckets = (buckets ?? []).filter((b) => b.mastery_score < 3);

    // Anti-Hoki priority:
    // 1. Frames that were missed earlier and are now due (requeue_after_turn <= totalInteractions && wrong_count > 0)
    // 2. Lowest mastery_score frames that have not been mastered yet
    const pool = incompleteBuckets.length > 0 ? incompleteBuckets : buckets ?? [];
    const sorted = [...pool].sort((a, b) => {
      const aDue = a.wrong_count > 0 && a.requeue_after_turn <= totalInteractions ? 0 : 1;
      const bDue = b.wrong_count > 0 && b.requeue_after_turn <= totalInteractions ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      if (a.mastery_score !== b.mastery_score) return a.mastery_score - b.mastery_score;
      return a.attempts - b.attempts;
    });

    const targetBucket = sorted[0];
    const targetFrameId = targetBucket?.frame_id ?? "F01";

    // Pick a drill matching tier & targetFrameId (or fallback to any drill in tier)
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
      drill: picked,
      bucket: pickedBucket,
      totalInteractions,
      buckets: buckets ?? [],
    });
  } catch (err) {
    console.error("GET /api/stage2/next failed:", err);
    return NextResponse.json({ error: "Gagal memuat soal drill." }, { status: 500 });
  }
}
