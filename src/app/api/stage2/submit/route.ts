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
    const [{ data: bucket }, { data: meta }] = await Promise.all([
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
        // Ask DeepSeek if user's variation is still grammatically valid for Bab 1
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

    // Anti-Hoki Mastery Bucket Logic (0..3)
    let nextScore = bucket.mastery_score;
    let nextRequeue = bucket.requeue_after_turn;
    let nextWrongCount = bucket.wrong_count;

    if (isCorrect) {
      if (!usedHint) {
        nextScore = Math.min(3, bucket.mastery_score + 1);
      }
      feedbackTitle = usedHint
        ? `Benar dengan Petunjuk (Skor tetap ${nextScore}/3)`
        : `Tepat! Pola dikuasai (${nextScore}/3)`;
    } else {
      nextScore = 0;
      nextWrongCount += 1;
      nextRequeue = nextTotalInteractions + 3;
      feedbackTitle = "Koreksi Pola di Tempat (Reset 0/3)";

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
        mastery_score: nextScore,
        current_tier: Math.max(bucket.current_tier, tier),
        attempts: bucket.attempts + 1,
        wrong_count: nextWrongCount,
        requeue_after_turn: nextRequeue,
        last_practiced_at: new Date().toISOString(),
      })
      .eq("id", bucket.id);

    // Compute suggested active tier and Stage 2 completion
    const { data: allBuckets } = await supabase
      .from("lr_stage2_buckets")
      .select("*")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1)
      .order("frame_id");

    const masteredCount = (allBuckets ?? []).filter((b) => b.mastery_score >= 3).length;
    const totalScoreSum = (allBuckets ?? []).reduce((s, b) => s + b.mastery_score, 0);
    const suggestedTier = totalScoreSum >= 24 ? 3 : totalScoreSum >= 12 ? 2 : 1;

    await supabase
      .from("lr_stage2_meta")
      .update({
        total_interactions: nextTotalInteractions,
        active_tier: suggestedTier,
      })
      .eq("profile_id", DEFAULT_PROFILE_ID);

    const allMastered =
      (allBuckets ?? []).length === 12 && (allBuckets ?? []).every((b) => b.mastery_score >= 3);

    if (allMastered) {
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
      bucketScore: nextScore,
      masteredCount,
      totalInteractions: nextTotalInteractions,
      suggestedTier,
      stage2Completed: allMastered,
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
