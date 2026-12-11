"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BAB1_CORE_FRAMES, Stage2DrillItem } from "@/data/bab1";
import { useTheme } from "@/components/ThemeProvider";
import {
  playCorrect,
  playLevelComplete,
  playMicStart,
  playMicStop,
  playStreak,
  playTap,
  playWrong,
} from "@/lib/sfx";
import { isAutoVoiceEnabled, speakGerman, useGermanSpeechRecognition } from "@/lib/speech";
import { Stage2BucketData } from "@/types/progress";

export default function Stage2Page() {
  const { theme, toggleTheme } = useTheme();
  const speech = useGermanSpeechRecognition();

  const [tier, setTier] = useState<1 | 2 | 3>(1);
  const [drill, setDrill] = useState<Stage2DrillItem | null>(null);
  const [allBuckets, setAllBuckets] = useState<Stage2BucketData[]>([]);
  const [totalInteractions, setTotalInteractions] = useState(0);
  const [meta, setMeta] = useState<{
    active_tier: 1 | 2 | 3;
    current_streak: number;
    tier1_completed: boolean;
    tier2_completed: boolean;
    tier3_completed: boolean;
  }>({
    active_tier: 1,
    current_streak: 0,
    tier1_completed: false,
    tier2_completed: false,
    tier3_completed: false,
  });
  const [displayStreak, setDisplayStreak] = useState(0);
  const [devBypass, setDevBypass] = useState(false);

  const [answer, setAnswer] = useState("");
  const [usedHint, setUsedHint] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showBucketOverview, setShowBucketOverview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [stage2Completed, setStage2Completed] = useState(false);

  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    title: string;
    reason: string;
    correctedSentence?: string;
  } | null>(null);

  const loadNextDrill = useCallback(
    async (targetTier?: 1 | 2 | 3, lastId?: string) => {
      const qs = new URLSearchParams();
      if (targetTier) qs.set("tier", String(targetTier));
      if (lastId) qs.set("lastDrillId", lastId);
      const res = await fetch(`/api/stage2/next?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setTier(data.tier ?? 1);
        setDrill(data.drill);
        setAllBuckets(data.buckets ?? []);
        setTotalInteractions(data.totalInteractions ?? 0);
        setDevBypass(Boolean(data.devBypass));
        if (data.meta) {
          setMeta(data.meta);
          setDisplayStreak(data.meta.current_streak ?? 0);
        }
        const done = Boolean(
          data.meta?.tier1_completed &&
            data.meta?.tier2_completed &&
            data.meta?.tier3_completed
        );
        setStage2Completed(done);
      }
      setAnswer("");
      setUsedHint(false);
      setShowHint(false);
      setFeedback(null);
      speech.reset();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    loadNextDrill();
  }, [loadNextDrill]);

  useEffect(() => {
    if (speech.transcript) {
      setAnswer(speech.transcript);
    }
  }, [speech.transcript]);

  const isTierUnlocked = (t: 1 | 2 | 3) => {
    if (devBypass) return true;
    if (t === 1) return true;
    if (t === 2) return meta.tier1_completed;
    return meta.tier2_completed;
  };

  const handleSelectTier = (nextTier: 1 | 2 | 3) => {
    if (!isTierUnlocked(nextTier)) return;
    playTap();
    setTier(nextTier);
    loadNextDrill(nextTier, drill?.id);
  };

  const handleInsertChar = (ch: string) => {
    playTap();
    setAnswer((prev) => prev + ch);
  };

  const handleCheck = async () => {
    if (!drill || submitting || feedback) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/stage2/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drillId: drill.id,
          frameId: drill.frameId,
          tier,
          userAnswer: answer,
          usedHint,
        }),
      });
      const data = await res.json();
      setFeedback({
        isCorrect: data.isCorrect,
        title: data.feedbackTitle,
        reason: data.feedbackReason,
        correctedSentence: data.correctedSentence,
      });

      if ((data.stage2Completed || data.tierJustCompleted) && data.isCorrect) {
        playLevelComplete();
      } else if (data.isCorrect && (data.currentStreak ?? 0) >= 3) {
        playStreak();
      } else if (data.isCorrect) {
        playCorrect();
      } else {
        playWrong();
      }

      const spokenTarget = data.correctedSentence || drill.expectedAnswer;
      if (isAutoVoiceEnabled() && spokenTarget) {
        setTimeout(() => {
          speakGerman(spokenTarget);
        }, data.isCorrect ? 380 : 550);
      }
      setAllBuckets(data.buckets ?? []);
      setTotalInteractions(data.totalInteractions ?? totalInteractions + 1);
      setStage2Completed(Boolean(data.stage2Completed));
      setDisplayStreak(data.currentStreak ?? 0);
      if (data.meta) setMeta(data.meta);
    } finally {
      setSubmitting(false);
    }
  };

  const framesAtCurrentTier = allBuckets.filter((b) => b.mastery_score >= tier).length;
  const doneTiersCount =
    (meta.tier1_completed ? 1 : 0) +
    (meta.tier2_completed ? 1 : 0) +
    (meta.tier3_completed ? 1 : 0);
  const s2Points =
    doneTiersCount >= 3 ? 9 : doneTiersCount * 3 + Math.min(3, displayStreak);
  const progressPct = Math.min(100, Math.round((s2Points / 9) * 100));

  const frameNumberLabel =
    BAB1_CORE_FRAMES.find((f) => f.id === drill?.frameId)?.number ?? "Frame #01";

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto pb-28">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95">
        <div className="px-lg py-md flex items-center justify-between gap-sm">
          <Link
            href="/"
            aria-label="Kembali ke Bab 1"
            className="inline-flex items-center gap-xs px-sm py-xs -ml-sm rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="font-label text-label-md">Bab 1</span>
          </Link>

          <div className="flex flex-col items-center">
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase tracking-wider">
              Stage 2 • Slot Drill
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Interaksi {totalInteractions} / 45+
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
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>
      </header>

      <main className="flex-1 px-lg py-xl flex flex-col gap-lg">
        {/* 3-Tier Escalation Switcher */}
        <section aria-label="Level eskalasi drill">
          <div
            role="tablist"
            aria-label="Tier eskalasi"
            className="grid grid-cols-3 gap-xs p-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {(
              [
                { id: 1, label: "1. Slot Swap", done: meta.tier1_completed },
                { id: 2, label: "2. Blind Trans.", done: meta.tier2_completed },
                { id: 3, label: "3. Twist & Trap", done: meta.tier3_completed },
              ] as const
            ).map((t) => {
              const unlocked = isTierUnlocked(t.id);
              const selected = tier === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  disabled={!unlocked}
                  aria-selected={selected}
                  onClick={() => handleSelectTier(t.id)}
                  className={`px-xs py-sm rounded-DEFAULT text-center transition-colors ${
                    selected
                      ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                      : unlocked
                      ? "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      : "text-light-on-surface-variant/45 dark:text-dark-on-surface-variant/40 cursor-not-allowed"
                  }`}
                >
                  <span className="font-label text-label-sm">
                    {t.label} {t.done ? "✓" : !unlocked ? "🔒" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Persistent 3-Streak & Mastery Bucket Bar */}
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-lg py-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-md">
            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => setShowBucketOverview((v) => !v)}
                className="text-left font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                Streak Tier {tier} (Anti-Hoki) • Lihat 12 Pola ({framesAtCurrentTier}/12)
              </button>
              <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                Benar berturut-turut:{" "}
                <strong className="font-semibold">{Math.min(3, displayStreak)} / 3</strong>{" "}
                {((tier === 1 && meta.tier1_completed) ||
                  (tier === 2 && meta.tier2_completed) ||
                  (tier === 3 && meta.tier3_completed)) &&
                  "• Tier Lulus ✓"}
              </span>
            </div>
            <div className="flex items-center gap-xs shrink-0">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`w-6 h-2 rounded-full transition-colors ${
                    idx < Math.min(3, displayStreak)
                      ? "bg-light-secondary dark:bg-dark-secondary"
                      : "bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
                  }`}
                />
              ))}
            </div>
          </div>

          {showBucketOverview && (
            <div className="grid grid-cols-4 gap-xs pt-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              {allBuckets.map((b) => (
                <div
                  key={b.frame_id}
                  className={`px-xs py-xs rounded-sm border text-center font-mono text-mono-sm ${
                    b.mastery_score >= 3
                      ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 text-light-on-secondary-container dark:text-dark-on-secondary-container"
                      : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  }`}
                >
                  {b.frame_id}: {b.mastery_score}/3
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Drill Prompt Card */}
        {drill && (
          <section aria-labelledby="drill-instruction">
            <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-lg">
              <div className="flex items-center justify-between gap-sm">
                <span className="inline-flex items-center px-sm py-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
                  {tier === 1
                    ? "Tier 1 • Guided Slot Swap"
                    : tier === 2
                    ? "Tier 2 • Blind Translation"
                    : "Tier 3 • Twist & Trap"}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {frameNumberLabel}
                </span>
              </div>

              <div className="flex flex-col gap-sm">
                <div className="p-md rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-sm">
                  <div className="flex flex-col">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {drill.caption}
                    </span>
                    {drill.anchorText && (
                      <p className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                        „{drill.anchorText}“
                      </p>
                    )}
                  </div>
                  {drill.anchorText && tier === 1 && (
                    <button
                      type="button"
                      onClick={() => speakGerman(drill.anchorText!)}
                      aria-label="Dengarkan kalimat awal"
                      className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary"
                    >
                      <span className="material-symbols-outlined text-[18px]">volume_up</span>
                    </button>
                  )}
                </div>

                {/* Instruksi Drill */}
                <div className="p-md rounded-DEFAULT border border-amber-200 dark:border-dark-tertiary-container bg-light-tertiary-container/45 dark:bg-dark-tertiary-container/30 flex items-start gap-sm">
                  <span className="material-symbols-outlined text-[18px] text-light-on-tertiary-container dark:text-dark-on-tertiary-container shrink-0 mt-0.5">
                    swap_horiz
                  </span>
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-light-on-tertiary-container dark:text-dark-on-tertiary-container uppercase tracking-wider">
                      Instruksi Drill
                    </span>
                    <p
                      id="drill-instruction"
                      className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface text-pretty"
                    >
                      {drill.instruction}
                    </p>
                  </div>
                </div>
              </div>

              {/* Input */}
              <div className="flex flex-col gap-sm">
                <label
                  htmlFor="drill-input"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Jawaban Kamu (Ketik atau Ucap)
                </label>
                <div className="relative flex items-center">
                  <input
                    id="drill-input"
                    type="text"
                    value={answer}
                    disabled={Boolean(feedback)}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !feedback) handleCheck();
                    }}
                    placeholder="Ketik kalimat Jerman di sini..."
                    autoComplete="off"
                    className="w-full pr-12 pl-lg py-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant font-body text-[16px] focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                  />
                  <button
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      if (speech.isListening) {
                        playMicStop();
                        speech.stop();
                      } else {
                        playMicStart();
                        speech.start();
                      }
                    }}
                    aria-label="Jawab dengan suara"
                    className={`absolute right-2 inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT transition-colors ${
                      speech.isListening
                        ? "bg-light-error text-light-on-error animate-pulse"
                        : "text-light-primary dark:text-dark-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">mic</span>
                  </button>
                </div>

                {speech.error && (
                  <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {speech.error}
                  </p>
                )}

                <div className="flex items-center justify-between gap-sm">
                  <div className="flex items-center gap-xs" aria-label="Karakter khusus Jerman">
                    {["ä", "ö", "ü", "ß"].map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => handleInsertChar(ch)}
                        className="px-md py-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowHint(true);
                      setUsedHint(true);
                    }}
                    className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Lihat Petunjuk
                  </button>
                </div>
              </div>

              {showHint && !feedback && (
                <div className="rounded-md p-md border border-amber-200 dark:border-dark-tertiary-container bg-light-tertiary-container/40 dark:bg-dark-tertiary-container/30 flex items-start gap-sm">
                  <span className="material-symbols-outlined text-[18px] text-light-on-tertiary-container dark:text-dark-on-tertiary-container">
                    lightbulb
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    {drill.hint}
                  </p>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-md p-lg border flex flex-col gap-xs ${
                    feedback.isCorrect
                      ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30"
                      : "border-light-error dark:border-dark-error bg-light-error-container/50 dark:bg-dark-error-container/30"
                  }`}
                >
                  <div className="flex items-center gap-xs">
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        feedback.isCorrect
                          ? "text-light-secondary dark:text-dark-secondary"
                          : "text-light-error dark:text-dark-error"
                      }`}
                    >
                      {feedback.isCorrect ? "check_circle" : "error"}
                    </span>
                    <span
                      className={`font-label text-label-md ${
                        feedback.isCorrect
                          ? "text-light-on-secondary-container dark:text-dark-on-secondary-container"
                          : "text-light-on-error-container dark:text-dark-on-error-container"
                      }`}
                    >
                      {feedback.title}
                    </span>
                  </div>
                  {!feedback.isCorrect && feedback.correctedSentence && (
                    <div className="flex items-center justify-between gap-sm">
                      <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Seharusnya: „{feedback.correctedSentence}“
                      </p>
                      <button
                        type="button"
                        onClick={() => speakGerman(feedback.correctedSentence!)}
                        className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center text-light-primary dark:text-dark-primary shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]">volume_up</span>
                      </button>
                    </div>
                  )}
                  <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-pretty">
                    {feedback.reason}
                  </p>
                </div>
              )}

              {!feedback ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCheck}
                  className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-95 disabled:opacity-50"
                >
                  <span className="font-label text-label-lg">
                    {submitting ? "Menilai dengan AI..." : "Periksa Jawaban"}
                  </span>
                </button>
              ) : stage2Completed ? (
                <Link
                  href="/bab/1/stage-3"
                  className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-95"
                >
                  <span className="font-label text-label-lg">
                    Stage 2 Lulus! Lanjut ke Stage 3 →
                  </span>
                </Link>
              ) : tier === 1 && meta.tier1_completed ? (
                <button
                  type="button"
                  onClick={() => handleSelectTier(2)}
                  className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-95"
                >
                  <span className="font-label text-label-lg">
                    Lanjut ke Tier 2: Blind Trans. →
                  </span>
                </button>
              ) : tier === 2 && meta.tier2_completed ? (
                <button
                  type="button"
                  onClick={() => handleSelectTier(3)}
                  className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-95"
                >
                  <span className="font-label text-label-lg">
                    Lanjut ke Tier 3: Twist &amp; Trap →
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => loadNextDrill(tier, drill.id)}
                  className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-95"
                >
                  <span className="font-label text-label-lg">Soal Berikutnya →</span>
                </button>
              )}
            </article>
          </section>
        )}
      </main>

      {/* Sticky Bottom Bucket Progress Dock */}
      <footer className="fixed bottom-0 inset-x-0 z-30 max-w-md mx-auto border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 px-lg py-md flex items-center justify-between gap-md">
        {stage2Completed ? (
          <Link
            href="/bab/1/stage-3"
            className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
          >
            <span className="font-label text-label-lg">
              Stage 2 Lulus! Lanjut ke Stage 3
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
        ) : tier === 1 && meta.tier1_completed ? (
          <button
            type="button"
            onClick={() => handleSelectTier(2)}
            className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          >
            <span className="font-label text-label-lg">
              Tier 1 Lulus! Lanjut Tier 2: Blind Trans.
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        ) : tier === 2 && meta.tier2_completed ? (
          <button
            type="button"
            onClick={() => handleSelectTier(3)}
            className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          >
            <span className="font-label text-label-lg">
              Tier 2 Lulus! Lanjut Tier 3: Twist &amp; Trap
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        ) : (
          <>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Target Lulus Tier {tier} (3 Benar Beruntun)
              </span>
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                Streak {Math.min(3, displayStreak)} / 3 • Tier {doneTiersCount}/3
              </span>
            </div>
            <div className="flex items-center gap-sm">
              <div className="w-20 h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-light-secondary dark:bg-dark-secondary transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                {progressPct}%
              </span>
            </div>
          </>
        )}
      </footer>
    </div>
  );
}
