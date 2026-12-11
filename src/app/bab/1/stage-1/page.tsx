"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BAB1_GRAMMAR_BLOCKS, BlockCode, Stage1Question } from "@/data/bab1";
import { useTheme } from "@/components/ThemeProvider";
import {
  playChipPlace,
  playChipUndo,
  playCorrect,
  playLevelComplete,
  playTap,
  playWrong,
} from "@/lib/sfx";
import { isAutoVoiceEnabled, speakGerman, speakGermanWord } from "@/lib/speech";
import { ProgressPayload } from "@/types/progress";

export default function Stage1Page() {
  const { theme, toggleTheme } = useTheme();
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [activeBlock, setActiveBlock] = useState<BlockCode>("1A");
  const [qIndex, setQIndex] = useState(0);

  // Per-question interactive state
  const [selectedErrorIdx, setSelectedErrorIdx] = useState<number | null>(null);
  const [selectedFix, setSelectedFix] = useState<string | null>(null);
  const [scramblePicked, setScramblePicked] = useState<number[]>([]);
  const [selectedContextOpt, setSelectedContextOpt] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    explanation: string;
    tip?: string;
  } | null>(null);

  const fetchProgress = async () => {
    const res = await fetch("/api/progress", { cache: "no-store" });
    if (res.ok) {
      const data: ProgressPayload = await res.json();
      setProgress(data);
      const firstIncomplete = data.stage1Blocks.find((b) => !b.completed)?.block_code;
      if (firstIncomplete) setActiveBlock(firstIncomplete);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, []);

  const blockConfig = useMemo(
    () => BAB1_GRAMMAR_BLOCKS.find((b) => b.code === activeBlock) ?? BAB1_GRAMMAR_BLOCKS[0],
    [activeBlock]
  );

  const blockRow = useMemo(
    () => progress?.stage1Blocks.find((b) => b.block_code === activeBlock),
    [progress, activeBlock]
  );

  const currentQuestion: Stage1Question =
    blockConfig.questions[qIndex % blockConfig.questions.length];

  const resetQuestionUI = () => {
    setSelectedErrorIdx(null);
    setSelectedFix(null);
    setScramblePicked([]);
    setSelectedContextOpt(null);
    setFeedback(null);
  };

  const handleSelectBlock = (code: BlockCode) => {
    playTap();
    setActiveBlock(code);
    setQIndex(0);
    resetQuestionUI();
  };

  const isBlockUnlocked = (code: BlockCode) => {
    if (!progress) return code === "1A";
    if (progress.profile.dev_bypass_cooling) return true;
    if (code === "1A") return true;
    if (code === "1B") return progress.stage1Blocks.find((b) => b.block_code === "1A")?.completed ?? false;
    return progress.stage1Blocks.find((b) => b.block_code === "1B")?.completed ?? false;
  };

  const submitAnswer = async (userAnswer: string, isCorrect: boolean) => {
    if (submitting || feedback) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/stage1/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blockCode: activeBlock,
          questionId: currentQuestion.id,
          questionType: currentQuestion.type,
          prompt: currentQuestion.prompt,
          userAnswer,
          expectedAnswer: currentQuestion.expectedAnswer,
          isCorrect,
          defaultExplanation: currentQuestion.explanationId,
        }),
      });
      const data = await res.json();
      setFeedback({
        isCorrect: data.isCorrect,
        explanation: data.explanation,
        tip: data.tip,
      });

      if (data.blockCompleted && data.isCorrect) {
        playLevelComplete();
      } else if (data.isCorrect) {
        playCorrect();
      } else {
        playWrong();
      }

      if (isAutoVoiceEnabled() && currentQuestion.expectedAnswer) {
        setTimeout(() => {
          speakGerman(currentQuestion.expectedAnswer);
        }, data.isCorrect ? 380 : 550);
      }

      const refreshed = await fetch("/api/progress", { cache: "no-store" });
      if (refreshed.ok) {
        setProgress(await refreshed.json());
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmErrorSpotting = () => {
    if (selectedErrorIdx === null || !selectedFix) return;
    const isCorrect =
      selectedErrorIdx === currentQuestion.wrongTokenIndex &&
      selectedFix === currentQuestion.correctFix;
    const tokenPicked = currentQuestion.tokens?.[selectedErrorIdx] ?? "";
    submitAnswer(`Ketuk "${tokenPicked}" → ganti "${selectedFix}"`, isCorrect);
  };

  const handleConfirmScramble = () => {
    const chips = currentQuestion.chips ?? [];
    if (scramblePicked.length !== chips.length) return;
    const assembled = scramblePicked.map((i) => chips[i]).join(" ").replace(/\s+([?.!])/g, "$1");
    const valid = (currentQuestion.validAnswers ?? [currentQuestion.expectedAnswer]).some(
      (v) => v.toLowerCase().replace(/[?.!]/g, "") === assembled.toLowerCase().replace(/[?.!]/g, "")
    );
    submitAnswer(assembled, valid);
  };

  const handleNextQuestion = () => {
    setQIndex((prev) => prev + 1);
    resetQuestionUI();
  };

  const streak = blockRow?.current_streak ?? 0;
  const allBlocksDone =
    (progress?.stage1Blocks ?? []).length === 3 &&
    (progress?.stage1Blocks ?? []).every((b) => b.completed);

  const stage1Pct = progress?.percentages.stage1Pct ?? 0;

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto pb-28">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95">
        <div className="px-lg py-md flex items-center justify-between gap-sm">
          <Link
            href="/"
            aria-label="Kembali ke Dashboard"
            className="inline-flex items-center gap-xs px-sm py-xs -ml-sm rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="font-label text-label-md">Bab 1</span>
          </Link>

          <div className="flex flex-col items-center">
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase tracking-wider">
              Stage 1 • Kalibrasi Logika
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Blok {activeBlock} • Soal {(qIndex % blockConfig.questions.length) + 1} /{" "}
              {blockConfig.questions.length}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ubah mode tampilan"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[18px]">
              {theme === "dark" ? "light_mode" : "dark_mode"}
            </span>
          </button>
        </div>

        <div className="w-full h-1 bg-light-surface-container dark:bg-dark-surface-container">
          <div
            className="h-full bg-light-primary dark:bg-dark-primary transition-all duration-surface-enter"
            style={{ width: `${Math.max(8, stage1Pct)}%` }}
          />
        </div>
      </header>

      <main className="flex-1 px-lg py-lg flex flex-col gap-lg">
        {/* Micro-Chunks Selector */}
        <section aria-label="Pecahan aturan grammar">
          <div className="grid grid-cols-3 gap-xs p-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            {BAB1_GRAMMAR_BLOCKS.map((b) => {
              const row = progress?.stage1Blocks.find((r) => r.block_code === b.code);
              const unlocked = isBlockUnlocked(b.code);
              const selected = b.code === activeBlock;
              return (
                <button
                  key={b.code}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => handleSelectBlock(b.code)}
                  className={`py-sm px-xs rounded-DEFAULT text-center transition-colors ${
                    selected
                      ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                      : unlocked
                      ? "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      : "text-light-on-surface-variant/50 dark:text-dark-on-surface-variant/40 cursor-not-allowed"
                  }`}
                >
                  <span className="font-label text-label-sm block">
                    {b.tabLabel} {row?.completed ? "✓" : !unlocked ? "🔒" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Rule + 3 Contrast Examples */}
        <section aria-labelledby="rule-title">
          <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-md">
            <div className="flex items-center justify-between gap-sm">
              <span className="inline-flex items-center px-sm py-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
                Blok {blockConfig.code} • Aturan Inti
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {blockRow?.completed ? "Blok Lulus ✓" : `Dijawab: ${blockRow?.total_answered ?? 0}`}
              </span>
            </div>

            <div className="flex flex-col gap-xs">
              <h1
                id="rule-title"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                {blockConfig.title}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {blockConfig.ruleDescription}
              </p>
            </div>

            <div className="flex flex-col gap-xs pt-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wider">
                3 Contoh Kontras
              </span>
              {blockConfig.examples.map((ex, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    playTap();
                    speakGerman(ex.sentence.replace(/^\d+\.\s*/, ""));
                  }}
                  className={`w-full text-left px-md py-sm rounded-DEFAULT border flex items-center justify-between gap-sm hover:opacity-90 transition-opacity ${
                    ex.isTrap
                      ? "bg-light-tertiary-container/45 dark:bg-dark-tertiary-container/30 border-amber-200 dark:border-dark-tertiary-container"
                      : "bg-light-secondary-container/35 dark:bg-dark-secondary-container/25 border-light-secondary-container dark:border-dark-secondary-container"
                  }`}
                >
                  <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface flex items-center gap-xs">
                    <span className="material-symbols-outlined text-[15px] text-light-primary dark:text-dark-primary shrink-0">
                      volume_up
                    </span>
                    <span>{ex.sentence}</span>
                  </span>
                  <span
                    className={`font-label text-label-sm shrink-0 ${
                      ex.isTrap
                        ? "text-light-on-tertiary-container dark:text-dark-on-tertiary-container"
                        : "text-light-on-secondary-container dark:text-dark-on-secondary-container"
                    }`}
                  >
                    {ex.tag}
                  </span>
                </button>
              ))}
            </div>
          </article>
        </section>

        {/* Syarat Lulus Blok: 4 Streak */}
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-lg py-md flex items-center justify-between gap-sm">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Syarat Lulus Blok (100% Akurasi)
            </span>
            <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {Math.min(4, streak)} / 4 soal berturut-turut benar
            </span>
          </div>
          <div className="flex items-center gap-xs shrink-0">
            {[0, 1, 2, 3].map((dotIdx) => (
              <span
                key={dotIdx}
                className={`w-4 h-2 rounded-full ${
                  dotIdx < streak
                    ? "bg-light-secondary dark:bg-dark-secondary"
                    : "bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
                }`}
              />
            ))}
          </div>
        </section>

        {/* Active Diagnostic Card */}
        <section className="flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Uji Diagnostik (Variasi Otomatis)
            </h2>
            <span className="px-sm py-xs rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
              {currentQuestion.type === "error"
                ? "1. Error Spotting"
                : currentQuestion.type === "scramble"
                ? "2. Rakit V2"
                : "3. Kontras du/Sie"}
            </span>
          </div>

          <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-md">
            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              {currentQuestion.prompt}
            </p>

            {/* TYPE 1: ERROR SPOTTING */}
            {currentQuestion.type === "error" && (
              <div className="flex flex-col gap-md">
                <div className="p-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center gap-sm">
                  {(currentQuestion.tokens ?? []).map((tok, idx) => {
                    const isPicked = selectedErrorIdx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          playTap();
                          if (!/^[?.!,]+$/.test(tok)) speakGermanWord(tok);
                          setSelectedErrorIdx(idx);
                        }}
                        className={`px-md py-xs rounded-sm border font-title text-title-md transition-colors ${
                          isPicked
                            ? "border-light-primary dark:border-dark-primary bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                            : "bg-light-surface-container-lowest dark:bg-dark-surface-container-high border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface"
                        }`}
                      >
                        {tok}
                      </button>
                    );
                  })}
                </div>

                {selectedErrorIdx !== null && !feedback && (
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Pilih perbaikan yang benar:
                    </span>
                    <div className="flex flex-wrap gap-xs">
                      {(currentQuestion.fixOptions ?? []).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            playChipPlace(1);
                            speakGermanWord(opt);
                            setSelectedFix(opt);
                          }}
                          className={`px-md py-xs rounded-DEFAULT border font-label text-label-md ${
                            selectedFix === opt
                              ? "border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                              : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!feedback && (
                  <button
                    type="button"
                    disabled={selectedErrorIdx === null || !selectedFix || submitting}
                    onClick={handleConfirmErrorSpotting}
                    className="w-full py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg disabled:opacity-40"
                  >
                    {submitting ? "Memeriksa..." : "Periksa Perbaikan"}
                  </button>
                )}
              </div>
            )}

            {/* TYPE 2: SCRAMBLE */}
            {currentQuestion.type === "scramble" && (
              <div className="flex flex-col gap-md">
                <div className="min-h-[52px] p-md rounded-md border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container flex flex-wrap items-center gap-xs">
                  {scramblePicked.length === 0 ? (
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Ketuk kata acak di bawah untuk menyusun...
                    </span>
                  ) : (
                    scramblePicked.map((chipIdx, orderIdx) => (
                      <button
                        key={`${chipIdx}-${orderIdx}`}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          playChipUndo();
                          setScramblePicked((prev) => prev.filter((_, i) => i !== orderIdx));
                        }}
                        className="px-md py-xs rounded-DEFAULT bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md"
                      >
                        {currentQuestion.chips?.[chipIdx]}
                      </button>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap gap-sm">
                  {(currentQuestion.chips ?? []).map((chip, idx) => {
                    const used = scramblePicked.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={used || Boolean(feedback)}
                        onClick={() => {
                          playChipPlace(scramblePicked.length);
                          if (!/^[?.!,]+$/.test(chip)) speakGermanWord(chip);
                          setScramblePicked((prev) => [...prev, idx]);
                        }}
                        className={`px-md py-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-md text-light-on-surface dark:text-dark-on-surface ${
                          used ? "opacity-40 cursor-not-allowed" : ""
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>

                {!feedback && (
                  <div className="flex gap-sm">
                    <button
                      type="button"
                      onClick={() => {
                        playChipUndo();
                        setScramblePicked([]);
                      }}
                      className="px-lg py-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      disabled={
                        scramblePicked.length !== (currentQuestion.chips?.length ?? 0) ||
                        submitting
                      }
                      onClick={handleConfirmScramble}
                      className="flex-1 py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg disabled:opacity-40"
                    >
                      {submitting ? "Memeriksa..." : "Periksa Susunan"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TYPE 3: CONTEXT */}
            {currentQuestion.type === "context" && (
              <div className="flex flex-col gap-sm">
                {currentQuestion.contextLabel && (
                  <span className="font-label text-label-sm text-light-on-tertiary-container dark:text-dark-on-tertiary-container">
                    {currentQuestion.contextLabel}
                  </span>
                )}
                {(currentQuestion.options ?? []).map((opt) => {
                  const picked = selectedContextOpt === opt.text;
                  return (
                    <div key={opt.text} className="flex items-center gap-xs">
                      <button
                        type="button"
                        disabled={Boolean(feedback) || submitting}
                        onClick={() => {
                          playTap();
                          setSelectedContextOpt(opt.text);
                          submitAnswer(opt.text, opt.isCorrect);
                        }}
                        className={`flex-1 text-left px-lg py-md rounded-DEFAULT border font-body text-body-md transition-colors ${
                          feedback && picked
                            ? opt.isCorrect
                              ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 text-light-on-surface dark:text-dark-on-surface"
                              : "border-light-error dark:border-dark-error bg-light-error-container/40 dark:bg-dark-error-container/30 text-light-on-surface dark:text-dark-on-surface"
                            : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:border-light-primary"
                        }`}
                      >
                        „{opt.text}“
                      </button>
                      <button
                        type="button"
                        aria-label={`Dengarkan ${opt.text}`}
                        onClick={() => {
                          playTap();
                          speakGerman(opt.text);
                        }}
                        className="w-10 h-11 shrink-0 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary inline-flex items-center justify-center"
                      >
                        <span className="material-symbols-outlined text-[18px]">volume_up</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* AI / Deterministic Feedback Box */}
            {feedback && (
              <div
                className={`p-md rounded-md border flex flex-col gap-xs ${
                  feedback.isCorrect
                    ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/35 dark:bg-dark-secondary-container/25"
                    : "border-light-error dark:border-dark-error bg-light-error-container/45 dark:bg-dark-error-container/30"
                }`}
              >
                <div className="flex items-center justify-between gap-sm">
                  <span
                    className={`font-label text-label-md ${
                      feedback.isCorrect
                        ? "text-light-on-secondary-container dark:text-dark-on-secondary-container"
                        : "text-light-on-error-container dark:text-dark-on-error-container"
                    }`}
                  >
                    {feedback.isCorrect
                      ? `Tepat! Jawaban: „${currentQuestion.expectedAnswer}“`
                      : `Belum Tepat (Streak Reset 0/4) — Seharusnya: „${currentQuestion.expectedAnswer}“`}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  {feedback.explanation}
                </p>
                {feedback.tip && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Tip: {feedback.tip}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="mt-xs w-full py-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Soal Berikutnya →
                </button>
              </div>
            )}
          </article>
        </section>
      </main>

      {/* Sticky Bottom Action Dock */}
      <footer className="fixed bottom-0 inset-x-0 z-30 max-w-md mx-auto border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 px-lg py-md">
        {allBlocksDone ? (
          <Link
            href="/bab/1/stage-2"
            className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
          >
            <span className="font-label text-label-lg">Stage 1 Lulus! Lanjut ke Stage 2</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
        ) : blockRow?.completed && activeBlock !== "1C" ? (
          <button
            type="button"
            onClick={() => handleSelectBlock(activeBlock === "1A" ? "1B" : "1C")}
            className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          >
            <span className="font-label text-label-lg">
              Blok {activeBlock} Lulus! Lanjut Blok {activeBlock === "1A" ? "1B" : "1C"}
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        ) : (
          <div className="w-full flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Blok {activeBlock}: {Math.min(4, streak)} / 4 beruntun
            </span>
            <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              Stage 1: {stage1Pct}%
            </span>
          </div>
        )}
      </footer>
    </div>
  );
}
