import { NextRequest, NextResponse } from "next/server";
import { BAB1_CORE_FRAMES, BAB1_MINI_DICTATION } from "@/data/bab1";
import { callDeepSeekJSON } from "@/lib/deepseek";
import { normalizeDictation, tokenSimilarityPercent } from "@/lib/evaluator";
import { DEFAULT_PROFILE_ID, ensureBab1Seeded, getSupabaseAdmin } from "@/lib/supabase";

export const preferredRegion = "sin1";
export const maxDuration = 60;

interface Stage3EvalAI {
  passed: boolean;
  score: number;
  feedback: string;
}

export async function POST(req: NextRequest) {
  try {
    await ensureBab1Seeded();
    const body = await req.json();
    const { itemId, mode, transcript, responseMs } = body as {
      itemId: string;
      mode: "shadow_text" | "blind_shadow" | "audio_trigger" | "dictation";
      transcript: string;
      responseMs?: number;
    };

    const supabase = getSupabaseAdmin();
    const { data: repRow, error: repErr } = await supabase
      .from("lr_stage3_reps")
      .select("*")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1)
      .eq("item_id", itemId)
      .eq("mode", mode)
      .single();

    if (repErr || !repRow) {
      return NextResponse.json({ error: "Item Stage 3 tidak ditemukan." }, { status: 404 });
    }

    const userText = (transcript || "").trim();
    let passed = false;
    let score = 0;
    let zone: "green" | "yellow" | "red" = "red";
    let badgeText = "";
    let feedbackMsg = "";

    if (mode === "dictation") {
      const dict = BAB1_MINI_DICTATION.find((d) => d.id === itemId);
      if (!dict) {
        return NextResponse.json({ error: "Soal dikte tidak ditemukan." }, { status: 404 });
      }
      const normUser = normalizeDictation(userText);
      const normExp = normalizeDictation(dict.expectedAnswer);
      const normAsciiExp = normExp
        .replace(/Ü/g, "UE")
        .replace(/Ö/g, "OE")
        .replace(/Ä/g, "AE");

      passed = Boolean(normUser) && (normUser === normExp || normUser === normAsciiExp);
      score = passed ? 100 : 0;
      zone = passed ? "green" : "red";
      badgeText = passed ? "Dikte Tepat ✓" : "Dikte Belum Tepat ✗";
      feedbackMsg = passed
        ? `Mantap! Jawaban "${dict.displayAnswer}" tertangkap dengan akurat.`
        : `Kamu menulis "${userText || "(kosong)"}", seharusnya "${dict.displayAnswer}". ${dict.hintId}`;

      if (!passed) {
        await supabase.from("lr_error_log").insert({
          profile_id: DEFAULT_PROFILE_ID,
          chapter_number: 1,
          stage: 3,
          pattern_ref: `${itemId}:dictation`,
          prompt_text: dict.label,
          user_answer: userText || "(kosong)",
          expected_answer: dict.displayAnswer,
          ai_feedback: feedbackMsg,
        });
      }
    } else {
      const frame = BAB1_CORE_FRAMES.find((f) => f.id === itemId);
      if (!frame) {
        return NextResponse.json({ error: "Core Frame tidak ditemukan." }, { status: 404 });
      }

      if (mode === "shadow_text" || mode === "blind_shadow") {
        // Compare against casual or formal target sentence
        const simCasual = tokenSimilarityPercent(userText, frame.casual.split("/")[0]);
        const simFormal = tokenSimilarityPercent(userText, frame.formal.split("/")[0]);
        const simBoth = Math.max(simCasual, simFormal);

        if (simBoth >= 78) {
          score = simBoth;
          passed = true;
          zone = "green";
          badgeText = "Pelafalan & Ritme Lulus";
          feedbackMsg = `Transkrip bersih: "${userText}". ${frame.phoneticTip}`;
        } else {
          const ai = await callDeepSeekJSON<Stage3EvalAI>(
            `Kamu menilai hasil Speech-to-Text shadowing Bahasa Jerman A1.
STT browser kadang sedikit berbeda tanda baca atau nama orang.
Nilai apakah ucapan user ("${userText}") cocok dengan kalimat target ("${frame.formal}" atau "${frame.casual}") minimal 75%.
Balas HANYA JSON: {"passed": boolean, "score": number (0-100), "feedback": "komentar singkat bahasa Indonesia max 2 kalimat"}`,
            `Target santai: ${frame.casual}
Target formal: ${frame.formal}
Transkrip STT user: ${userText}`,
            {
              passed: simBoth >= 75,
              score: simBoth,
              feedback:
                simBoth >= 75
                  ? `Pelafalan cukup bersih (${simBoth}%).`
                  : `Terdeteksi "${userText}". Ulangi dengan ritme jelas sesuai audio (${frame.formal}).`,
            },
            { maxTokens: 450, temperature: 0.2 }
          );
          score = ai.data.score;
          passed = ai.data.passed;
          zone = passed ? "green" : "red";
          badgeText = passed ? "Pelafalan & Ritme Lulus" : "Ulangi Pelafalan";
          feedbackMsg = ai.data.feedback;
        }
      } else {
        // mode === "audio_trigger" -> Semantic/Grammar check + 3-Zone Fluency Timer (<5s green, 5-10s yellow, >10s red)
        const elapsedMs = typeof responseMs === "number" ? responseMs : 4000;
        const ai = await callDeepSeekJSON<Stage3EvalAI>(
          `Kamu menilai respon spontan Bahasa Jerman A1 (Audio Trigger).
User mendengar pertanyaan audio Jerman: "${frame.audioTriggerQuestionDe}".
Target respon: ${frame.audioTriggerExpectedDesc}
Periksa apakah jawaban user ("${userText}") benar secara makna, konjugasi, dan posisi kata kerja V2.
Balas HANYA JSON: {"passed": boolean, "score": number (0-100), "feedback": "penjelasan singkat bahasa Indonesia max 2 kalimat"}`,
          `Pertanyaan audio: ${frame.audioTriggerQuestionDe}
Jawaban user: ${userText || "(kosong)"}`,
          {
            passed: userText.length >= 4,
            score: userText.length >= 4 ? 85 : 0,
            feedback:
              userText.length >= 4
                ? `Respon "${userText}" diterima.`
                : "Tidak ada suara/jawaban terdeteksi.",
          },
          { maxTokens: 450, temperature: 0.25 }
        );

        score = ai.data.score;
        if (!ai.data.passed || elapsedMs > 10000) {
          passed = false;
          zone = "red";
          badgeText =
            elapsedMs > 10000
              ? "Gagal — Terlalu Lama (> 10 dtk)"
              : "Gagal — Pola/Grammar Salah";
          feedbackMsg = ai.data.passed
            ? `Kalimatmu benar, tapi waktu respon ${(elapsedMs / 1000).toFixed(1)} dtk (> 10 dtk). Ulangi sampai refleks di bawah 5 detik.`
            : ai.data.feedback;
        } else if (elapsedMs >= 5000) {
          passed = false;
          zone = "yellow";
          badgeText = "Benar tapi Mikir (5–10 dtk)";
          feedbackMsg = `Kalimatmu sudah benar ("${userText}"), tapi jeda mikir ${(elapsedMs / 1000).toFixed(1)} dtk. Ulangi sekali lagi supaya tembus < 5 detik!`;
        } else {
          passed = true;
          zone = "green";
          badgeText = "Lulus Refleks (< 5 dtk)";
          feedbackMsg = `Refleks cepat ${(elapsedMs / 1000).toFixed(1)} dtk! ${ai.data.feedback}`;
        }
      }

      if (!passed) {
        await supabase.from("lr_error_log").insert({
          profile_id: DEFAULT_PROFILE_ID,
          chapter_number: 1,
          stage: 3,
          pattern_ref: `${itemId}:${mode}`,
          prompt_text: frame.audioTriggerQuestionDe,
          user_answer: userText || "(kosong)",
          expected_answer: frame.formal,
          ai_feedback: feedbackMsg,
        });
      }
    }

    const finalPassed = repRow.passed || passed;
    await supabase
      .from("lr_stage3_reps")
      .update({
        passed: finalPassed,
        best_score: Math.max(repRow.best_score ?? 0, score),
        best_response_ms:
          typeof responseMs === "number"
            ? repRow.best_response_ms
              ? Math.min(repRow.best_response_ms, responseMs)
              : responseMs
            : repRow.best_response_ms,
        attempts: (repRow.attempts ?? 0) + 1,
        last_transcript: userText,
        updated_at: new Date().toISOString(),
      })
      .eq("id", repRow.id);

    // Check if all 46 items (36 oral + 10 dictation) are passed
    const { data: allReps } = await supabase
      .from("lr_stage3_reps")
      .select("item_id, mode, passed")
      .eq("profile_id", DEFAULT_PROFILE_ID)
      .eq("chapter_number", 1);

    const oralPassedCount = (allReps ?? []).filter(
      (r) => r.mode !== "dictation" && r.passed
    ).length;
    const dictPassedCount = (allReps ?? []).filter(
      (r) => r.mode === "dictation" && r.passed
    ).length;
    const allStage3Completed = oralPassedCount >= 36 && dictPassedCount >= 10;

    if (allStage3Completed) {
      const { data: ch } = await supabase
        .from("lr_chapter_progress")
        .select("*")
        .eq("profile_id", DEFAULT_PROFILE_ID)
        .eq("chapter_number", 1)
        .single();

      if (ch && ch.stage3_status !== "completed") {
        const now = new Date();
        const unlockAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        await supabase
          .from("lr_chapter_progress")
          .update({
            stage3_status: "completed",
            stage4_status: ch.stage4_status === "locked" ? "active" : ch.stage4_status,
            stage3_completed_at: now.toISOString(),
            stage4_unlock_at: unlockAt.toISOString(),
            updated_at: now.toISOString(),
          })
          .eq("id", ch.id);
      }
    }

    return NextResponse.json({
      passed,
      zone,
      score,
      badgeText,
      feedbackMsg,
      oralPassedCount,
      dictPassedCount,
      allStage3Completed,
    });
  } catch (err) {
    console.error("POST /api/stage3/submit failed:", err);
    return NextResponse.json(
      { error: "Gagal mengevaluasi setoran Stage 3." },
      { status: 500 }
    );
  }
}
