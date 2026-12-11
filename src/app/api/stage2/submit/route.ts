import { NextRequest, NextResponse } from "next/server";
import { BAB1_DRILL_BANK } from "@/data/bab1";
import { callDeepSeekJSON } from "@/lib/deepseek";
import { isDeterministicGermanMatch } from "@/lib/evaluator";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";

export const preferredRegion = "sin1";
export const maxDuration = 60;

interface Stage2GradeAI {
  isCorrect: boolean;
  reason: string;
  correctedSentence: string;
}

export async function POST(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const body = await req.json();
    const { drillId, frameId, tier, userAnswer, usedHint } = body as {
      drillId: string;
      frameId: string;
      tier: 1 | 2 | 3;
      userAnswer: string;
      usedHint?: boolean;
    };

    const drill = BAB1_DRILL_BANK.find((d) => d.id === drillId);
    if (!drill) {
      return NextResponse.json({ error: "Soal drill tidak ditemukan." }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    const [{ data: profile }, { data: bucket }, { data: meta }] = await Promise.all([
      supabase.from("lr_profiles").select("dev_bypass_cooling").eq("id", DEFAULT_PROFILE_ID).single(),
      supabase
        .from("lr_stage2_buckets")
        .select("*")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .eq("frame_id", frameId || drill.frameId)
        .single(),
      supabase.from("lr_stage2_meta").select("*").eq("profile_id", DEFAULT_PROFILE_ID).single(),
    ]);

    if (!bucket || !meta) {
      return NextResponse.json({ error: "State Stage 2 tidak ditemukan." }, { status: 404 });
    }

    const bypass = Boolean(profile?.dev_bypass_cooling);
    if (!bypass) {
      if (tier === 2 && !meta.tier1_completed) {
        return NextResponse.json(
          { error: "Tier 2 masih terkunci. Selesaikan Tier 1 dulu." },
          { status: 403 }
        );
      }
      if (tier === 3 && !meta.tier2_completed) {
        return NextResponse.json(
          { error: "Tier 3 masih terkunci. Selesaikan Tier 2 dulu." },
          { status: 403 }
        );
      }
    }

    const trimmed = (userAnswer || "").trim();
    let isCorrect = false;
    let feedbackTitle = "";
    let feedbackReason = "";
    let correctedSentence = drill.expectedAnswer;

    if (!trimmed) {
      isCorrect = false;
      feedbackReason =
        "Jawaban masih kosong. Perhatikan pola V2 dan akhiran konjugasi subjeknya.";
    } else {
      const det = isDeterministicGermanMatch(
        trimmed,
        drill.expectedAnswer,
        drill.acceptedVariants ?? []
      );

      if (det.matched) {
        isCorrect = true;
        feedbackReason = det.usedAsciiFallback
          ? `Benar secara struktur! Catatan kecil: di tulisan resmi Jerman gunakan umlaut/ß seperti "${drill.expectedAnswer}".`
          : `Refleks konjugasi (${drill.grammarFocus}) dan posisi V2 sudah tepat.`;
      } else {
        const ai = await callDeepSeekJSON<Stage2GradeAI>(
          `Kamu adalah penilai drill Bahasa Jerman A1 Bab 1 (Guten Tag!).
Aturan Bab 1:
- Kata kerja wajib di posisi ke-2 (V2) untuk kalimat pernyataan & W-Fragen.
- Konjugasi harus tepat: ich (-e), du (-st), er/sie (-t), Sie (-en).
- Verb sein (bin/bist/ist/sind) dan sprechen (sprichst/spricht) harus akurat.
- Register santai (du/dir/deine) vs formal (Sie/Ihnen/Ihre) harus sesuai instruksi.
Nilai apakah jawaban user sah secara grammar dan sesuai instruksi soal.
Balas HANYA JSON:
{"isCorrect": boolean, "reason": "penjelasan 1-2 kalimat bahasa Indonesia", "correctedSentence": "kalimat Jerman yang benar"}`,
          `Konteks: ${drill.caption}
${drill.anchorText ? `Kalimat awal: ${drill.anchorText}` : ""}
Instruksi: ${drill.instruction}
Kunci utama: ${drill.expectedAnswer}
Jawaban user: ${trimmed}`,
          {
            isCorrect: false,
            reason: `Belum tepat pada pola ${drill.grammarFocus}. Jawaban yang diharapkan: "${drill.expectedAnswer}".`,
            correctedSentence: drill.expectedAnswer,
          },
          { maxTokens: 500, temperature: 0.2 }
        );

        isCorrect = Boolean(ai.data.isCorrect);
        feedbackReason = ai.data.reason;
        correctedSentence = ai.data.correctedSentence || drill.expectedAnswer;
      }
    }

    const nextTotalInteractions = (meta.total_interactions ?? 0) + 1;
    const prevStreak = meta.current_streak ?? 0;

    // Persistent 3-streak + per-frame Tier mastery score
    let nextStreak = prevStreak;
    let nextFrameScore = bucket.mastery_score;
    let nextRequeue = bucket.requeue_after_turn;
    let nextWrongCount = bucket.wrong_count;

    if (isCorrect) {
      if (!usedHint) {
        nextStreak = prevStreak + 1;
        nextFrameScore = Math.max(bucket.mastery_score, tier);
        feedbackTitle = `Tepat! Streak ${Math.min(3, nextStreak)}/3 (${drill.frameId} ✓)`;
      } else {
        feedbackTitle = `Benar dengan Petunjuk (Streak tetap ${Math.min(3, nextStreak)}/3)`;
      }
    } else {
      nextStreak = 0;
      nextFrameScore = Math.min(bucket.mastery_score, tier - 1);
      nextWrongCount += 1;
      nextRequeue = nextTotalInteractions + 3;
      feedbackTitle = "Koreksi Pola di Tempat (Streak Reset 0/3)";

      await supabase.from("lr_error_log").insert({
        profile_id: DEFAULT_PROFILE_ID,
        chapter_number: 1,
        stage: 2,
        pattern_ref: `${drill.frameId}:T${tier}`,
        prompt_text: `${drill.anchorText ? drill.anchorText + " → " : ""}${drill.instruction}`,
        user_answer: trimmed || "(kosong)",
        expected_answer: correctedSentence,
        ai_feedback: feedbackReason,
      });
    }

    await supabase
      .from("lr_stage2_buckets")
      .update({
        mastery_score: nextFrameScore,
        current_tier: Math.max(bucket.current_tier, tier),
        attempts: bucket.attempts + 1,
        wrong_count: nextWrongCount,
        requeue_after_turn: nextRequeue,
        last_practiced_at: new Date().toISOString(),
      })
      .eq("id", bucket.id);

    const { data: allBuckets } = await supabase
      .from("lr_stage2_buckets")
      .select("*")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1)
      .order("frame_id");

    const framesAtTier = (allBuckets ?? []).filter((b) => b.mastery_score >= tier).length;
    const allFramesAtTier = (allBuckets ?? []).length === 12 && framesAtTier === 12;

    let tier1Completed = Boolean(meta.tier1_completed);
    let tier2Completed = Boolean(meta.tier2_completed);
    let tier3Completed = Boolean(meta.tier3_completed);
    let nextActiveTier = meta.active_tier ?? 1;
    let storedStreak = nextStreak;
    let tierJustCompleted = false;

    if (tier === 1 && !tier1Completed && allFramesAtTier && nextStreak >= 3) {
      tier1Completed = true;
      nextActiveTier = Math.max(nextActiveTier, 2);
      storedStreak = 0; // Fresh 0/3 streak when moving to Tier 2
      tierJustCompleted = true;
    } else if (tier === 2 && !tier2Completed && allFramesAtTier && nextStreak >= 3) {
      tier2Completed = true;
      nextActiveTier = Math.max(nextActiveTier, 3);
      storedStreak = 0; // Fresh 0/3 streak when moving to Tier 3
      tierJustCompleted = true;
    } else if (tier === 3 && !tier3Completed && allFramesAtTier && nextStreak >= 3) {
      tier3Completed = true;
      nextActiveTier = 3;
      tierJustCompleted = true;
    }

    await supabase
      .from("lr_stage2_meta")
      .update({
        total_interactions: nextTotalInteractions,
        active_tier: nextActiveTier,
        current_streak: storedStreak,
        tier1_completed: tier1Completed,
        tier2_completed: tier2Completed,
        tier3_completed: tier3Completed,
      })
      .eq("profile_id", DEFAULT_PROFILE_ID);

    const masteredCount = (allBuckets ?? []).filter((b) => b.mastery_score >= 3).length;
    const stage2Completed =
      tier3Completed ||
      ((allBuckets ?? []).length === 12 && (allBuckets ?? []).every((b) => b.mastery_score >= 3));

    if (stage2Completed) {
      const { data: ch } = await supabase
        .from("lr_chapter_progress")
        .select("stage3_status")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .single();

      await supabase
        .from("lr_chapter_progress")
        .update({
          stage2_status: "completed",
          stage3_status: ch?.stage3_status === "locked" ? "active" : ch?.stage3_status,
          updated_at: new Date().toISOString(),
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);
    }

    return NextResponse.json({
      isCorrect,
      feedbackTitle,
      feedbackReason,
      correctedSentence,
      bucketScore: nextFrameScore,
      currentStreak: nextStreak,
      tierJustCompleted,
      framesAtTier,
      masteredCount,
      totalInteractions: nextTotalInteractions,
      meta: {
        total_interactions: nextTotalInteractions,
        active_tier: nextActiveTier,
        current_streak: storedStreak,
        tier1_completed: tier1Completed,
        tier2_completed: tier2Completed,
        tier3_completed: tier3Completed,
      },
      stage2Completed,
      buckets: allBuckets ?? [],
    });
  } catch (err) {
    console.error("POST /api/stage2/submit failed:", err);
    return NextResponse.json(
      { error: "Gagal menilai jawaban Stage 2." },
      { status: 500 }
    );
  }
}
