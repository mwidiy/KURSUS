import { NextRequest, NextResponse } from "next/server";
import { callDeepSeekJSON } from "@/lib/deepseek";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";
import { BlockCode, QuestionType } from "@/data/bab1";

export const preferredRegion = "sin1";
export const maxDuration = 60;

interface Stage1FeedbackAI {
  explanation: string;
  tip: string;
}

export async function POST(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const body = await req.json();
    const {
      blockCode,
      questionId,
      questionType,
      prompt,
      userAnswer,
      expectedAnswer,
      isCorrect,
      defaultExplanation,
    } = body as {
      blockCode: BlockCode;
      questionId: string;
      questionType: QuestionType;
      prompt: string;
      userAnswer: string;
      expectedAnswer: string;
      isCorrect: boolean;
      defaultExplanation?: string;
    };

    const supabase = getSupabaseAdmin();
    const { data: blockRow, error: fetchErr } = await supabase
      .from("lr_stage1_blocks")
      .select("*")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1)
      .eq("block_code", blockCode)
      .single();

    if (fetchErr || !blockRow) {
      return NextResponse.json({ error: "Blok Stage 1 tidak ditemukan." }, { status: 404 });
    }

    let explanation = defaultExplanation || "";
    let tip = "";

    if (!isCorrect) {
      const aiRes = await callDeepSeekJSON<Stage1FeedbackAI>(
        `Kamu adalah Mentor AI Bahasa Jerman A1 yang tegas tapi jelas dalam Bahasa Indonesia.
User sedang di Stage 1 (Kalibrasi Logika Grammar Bab 1: Guten Tag!).
Berikan penjelasan singkat (maksimal 2 kalimat) kenapa jawaban user salah sesuai aturan blok ${blockCode}, dan 1 tip kilat anti-jebakan.
Balas HANYA JSON: {"explanation":"...","tip":"..."}`,
        `Soal (${questionType}): ${prompt}
Jawaban user: ${userAnswer}
Jawaban benar: ${expectedAnswer}`,
        {
          explanation:
            defaultExplanation ||
            `Belum tepat. Bentuk yang benar adalah "${expectedAnswer}". Perhatikan posisi kata kerja ke-2 dan akhiran subjeknya.`,
          tip: "Cek dulu siapa subjeknya (ich/du/er/Sie), lalu kunci kata kerja di posisi ke-2.",
        },
        { maxTokens: 450, temperature: 0.3 }
      );
      explanation = aiRes.data.explanation;
      tip = aiRes.data.tip;

      await supabase.from("lr_error_log").insert({
        profile_id: DEFAULT_PROFILE_ID,
        chapter_number: 1,
        stage: 1,
        pattern_ref: `${blockCode}:${questionId}`,
        prompt_text: prompt,
        user_answer: userAnswer,
        expected_answer: expectedAnswer,
        ai_feedback: explanation,
      });
    } else {
      explanation =
        defaultExplanation ||
        `Tepat! Kalimat "${expectedAnswer}" sudah sesuai aturan Blok ${blockCode}.`;
    }

    const prevTypes: string[] = Array.isArray(blockRow.types_completed)
      ? blockRow.types_completed
      : [];
    const nextTypes =
      isCorrect && !prevTypes.includes(questionType)
        ? [...prevTypes, questionType]
        : prevTypes;

    const nextStreak = isCorrect ? blockRow.current_streak + 1 : 0;
    const nextTotal = blockRow.total_answered + 1;
    const nextCorrect = blockRow.correct_count + (isCorrect ? 1 : 0);
    const blockCompleted = blockRow.completed || nextStreak >= 4;

    await supabase
      .from("lr_stage1_blocks")
      .update({
        current_streak: blockCompleted ? Math.max(4, nextStreak) : nextStreak,
        total_answered: nextTotal,
        correct_count: nextCorrect,
        types_completed: nextTypes,
        completed: blockCompleted,
        completed_at:
          blockCompleted && !blockRow.completed_at
            ? new Date().toISOString()
            : blockRow.completed_at,
      })
      .eq("id", blockRow.id);

    // Check if all 3 blocks (1A, 1B, 1C) are now completed -> unlock Stage 2
    const { data: allBlocks } = await supabase
      .from("lr_stage1_blocks")
      .select("block_code, completed")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1);

    const allCompleted =
      (allBlocks ?? []).length === 3 && (allBlocks ?? []).every((b) => b.completed);

    if (allCompleted) {
      const { data: ch } = await supabase
        .from("lr_chapter_progress")
        .select("stage2_status")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .single();

      await supabase
        .from("lr_chapter_progress")
        .update({
          stage1_status: "completed",
          stage2_status: ch?.stage2_status === "locked" ? "active" : ch?.stage2_status,
          updated_at: new Date().toISOString(),
        })
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1);
    }

    return NextResponse.json({
      isCorrect,
      explanation,
      tip,
      currentStreak: blockCompleted ? Math.max(4, nextStreak) : nextStreak,
      blockCompleted,
      allStage1Completed: allCompleted,
    });
  } catch (err) {
    console.error("POST /api/stage1/submit failed:", err);
    return NextResponse.json(
      { error: "Gagal memproses jawaban Stage 1." },
      { status: 500 }
    );
  }
}
