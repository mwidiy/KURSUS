"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BAB1_CORE_FRAMES, BAB1_MINI_DICTATION } from "@/data/bab1";
import { useTheme } from "@/components/ThemeProvider";
import {
  playCorrect,
  playLevelComplete,
  playMicStart,
  playMicStop,
  playTap,
  playWrong,
  playYellow,
} from "@/lib/sfx";
import { speakGerman, useGermanSpeechRecognition } from "@/lib/speech";
import { ProgressPayload } from "@/types/progress";

type Stage3Mode = "shadow_text" | "blind_shadow" | "audio_trigger" | "dictation";

export default function Stage3Page() {
  const { theme, toggleTheme } = useTheme();
  const speech = useGermanSpeechRecognition();

  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [mode, setMode] = useState<Stage3Mode>("shadow_text");
  const [frameIdx, setFrameIdx] = useState(0);
  const [dictIdx, setDictIdx] = useState(0);
  const [speed, setSpeed] = useState<1.0 | 0.8>(1.0);
  const [register, setRegister] = useState<"formal" | "casual">("formal");

  const [manualText, setManualText] = useState("");
  const [dictInput, setDictInput] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);

  // Fluency timer for Mode 3 (Audio Trigger)
  const [triggerReadyAt, setTriggerReadyAt] = useState<number | null>(null);
  const [liveSeconds, setLiveSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    passed: boolean;
    zone: "green" | "yellow" | "red";
    score: number;
    badgeText: string;
    feedbackMsg: string;
    transcriptUsed: string;
    elapsedSec?: number;
  } | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadProgress = async () => {
    const res = await fetch("/api/progress", { cache: "no-store" });
    if (res.ok) {
      setProgress(await res.json());
    }
  };

  useEffect(() => {
    loadProgress();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (speech.transcript) {
      setManualText(speech.transcript);
    }
  }, [speech.transcript]);

  // Live fluency timer during Audio Trigger mode
  useEffect(() => {
    if (!triggerReadyAt || evalResult) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setLiveSeconds((Date.now() - triggerReadyAt) / 1000);
    }, 100);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [triggerReadyAt, evalResult]);

  const currentFrame = BAB1_CORE_FRAMES[frameIdx];
  const currentDict = BAB1_MINI_DICTATION[dictIdx];

  const reps = progress?.stage3Reps ?? [];
  const oralPassedCount = reps.filter((r) => r.mode !== "dictation" && r.passed).length;
  const dictPassedCount = reps.filter((r) => r.mode === "dictation" && r.passed).length;
  const stage3Pct = progress?.percentages.stage3Pct ?? 0;
  const allDone = oralPassedCount >= 36 && dictPassedCount >= 10;

  const frameRepStatus = useMemo(() => {
    const byMode = new Map<string, boolean>();
    for (const r of reps) {
      if (r.item_id === currentFrame.id) {
        byMode.set(r.mode, r.passed);
      }
    }
    return {
      shadow_text: byMode.get("shadow_text") ?? false,
      blind_shadow: byMode.get("blind_shadow") ?? false,
      audio_trigger: byMode.get("audio_trigger") ?? false,
    };
  }, [reps, currentFrame.id]);

  const resetInteraction = () => {
    setEvalResult(null);
    setManualText("");
    setDictInput("");
    setTriggerReadyAt(null);
    setLiveSeconds(0);
    speech.reset();
  };

  const handlePlayAudio = () => {
    setIsPlaying(true);
    let textToSpeak = "";
    if (mode === "dictation") {
      textToSpeak = currentDict.ttsScript;
    } else if (mode === "audio_trigger") {
      textToSpeak = currentFrame.audioTriggerQuestionDe;
    } else {
      textToSpeak = register === "formal" ? currentFrame.formal : currentFrame.casual;
    }

    speakGerman(textToSpeak, speed, () => {
      setIsPlaying(false);
      if (mode === "audio_trigger" && !evalResult) {
        setTriggerReadyAt(Date.now());
      }
    });
  };

  const submitEvaluation = async (
    targetMode: Stage3Mode,
    itemId: string,
    transcript: string,
    responseMs?: number
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/stage3/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          mode: targetMode,
          transcript,
          responseMs,
        }),
      });
      const data = await res.json();
      setEvalResult({
        passed: data.passed,
        zone: data.zone,
        score: data.score,
        badgeText: data.badgeText,
        feedbackMsg: data.feedbackMsg,
        transcriptUsed: transcript,
        elapsedSec: responseMs ? responseMs / 1000 : undefined,
      });
      if (data.allStage3Completed && data.passed) {
        playLevelComplete();
      } else if (data.zone === "green") {
        playCorrect();
      } else if (data.zone === "yellow") {
        playYellow();
      } else {
        playWrong();
      }
      setTriggerReadyAt(null);
      await loadProgress();
    } finally {
      setSubmitting(false);
    }
  };

  const handleMicToggle = () => {
    if (speech.isListening) {
      playMicStop();
      speech.stop();
      return;
    }
    playMicStart();
    const startTs = triggerReadyAt ?? Date.now();
    speech.start((finalText) => {
      const elapsedMs = Date.now() - startTs;
      submitEvaluation(mode, currentFrame.id, finalText, elapsedMs);
    });
  };

  const handleManualOralSubmit = () => {
    if (!manualText.trim()) return;
    const elapsedMs = triggerReadyAt ? Date.now() - triggerReadyAt : 3200;
    submitEvaluation(mode, currentFrame.id, manualText.trim(), elapsedMs);
  };

  const handleDictationSubmit = () => {
    if (!dictInput.trim()) return;
    submitEvaluation("dictation", currentDict.id, dictInput.trim());
  };

  const modeBadgeLabel =
    mode === "shadow_text"
      ? "Shadowing dengan Teks"
      : mode === "blind_shadow"
      ? "Blind Shadowing (Tanpa Teks)"
      : mode === "audio_trigger"
      ? "Audio Trigger (< 5 Detik)"
      : "Mini Dictation (Ejaan & Angka)";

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
              Stage 3 • Ear &amp; Mouth
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Lisan {oralPassedCount}/36 • Dikte {dictPassedCount}/10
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
            style={{ width: `${Math.max(4, stage3Pct)}%` }}
          />
        </div>
      </header>

      <main className="flex-1 px-lg py-xl flex flex-col gap-lg">
        {/* 4 Variasi Wajib Switcher */}
        <section aria-label="Mode latihan Stage 3">
          <div
            role="tablist"
            className="grid grid-cols-2 gap-xs p-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {(
              [
                { key: "shadow_text", label: "1. Shadow Teks" },
                { key: "blind_shadow", label: "2. Blind Shadow" },
                { key: "audio_trigger", label: "3. Audio Refleks" },
                { key: "dictation", label: "4. Mini Dictation" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={mode === tab.key}
                onClick={() => {
                  playTap();
                  setMode(tab.key);
                  resetInteraction();
                }}
                className={`px-sm py-sm rounded-DEFAULT text-center transition-colors ${
                  mode === tab.key
                    ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                }`}
              >
                <span className="font-label text-label-sm">{tab.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Per-Frame 3x Repetition Strip (for oral modes) */}
        {mode !== "dictation" && (
          <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-lg py-md flex flex-col gap-sm">
            <div className="flex items-center justify-between gap-sm">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {currentFrame.number} • {currentFrame.functionLabel}
                </span>
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  1. Teks {frameRepStatus.shadow_text ? "✓" : "•"} 2. Blind{" "}
                  {frameRepStatus.blind_shadow ? "✓" : "•"} 3. Refleks{" "}
                  {frameRepStatus.audio_trigger ? "✓" : ""}
                </span>
              </div>
              <div className="flex items-center gap-xs shrink-0">
                {[
                  frameRepStatus.shadow_text,
                  frameRepStatus.blind_shadow,
                  frameRepStatus.audio_trigger,
                ].map((done, i) => (
                  <span
                    key={i}
                    className={`w-5 h-2 rounded-full ${
                      done
                        ? "bg-light-secondary dark:bg-dark-secondary"
                        : "bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Frame quick selector */}
            <div className="flex items-center gap-xs overflow-x-auto pb-xs">
              {BAB1_CORE_FRAMES.map((f, idx) => {
                const frameDone =
                  reps.filter((r) => r.item_id === f.id && r.passed).length === 3;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFrameIdx(idx);
                      resetInteraction();
                    }}
                    className={`px-sm py-xs rounded-sm font-mono text-mono-sm shrink-0 border ${
                      idx === frameIdx
                        ? "border-light-primary dark:border-dark-primary bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                        : frameDone
                        ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 text-light-on-secondary-container dark:text-dark-on-secondary-container"
                        : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    }`}
                  >
                    #{idx + 1}
                    {frameDone ? "✓" : ""}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Main Studio Card */}
        <section>
          <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-lg">
            <div className="flex items-center justify-between gap-sm">
              <span className="inline-flex items-center px-sm py-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
                {modeBadgeLabel}
              </span>

              <div className="flex items-center gap-xs">
                {mode !== "dictation" && mode !== "audio_trigger" && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setRegister((r) => (r === "formal" ? "casual" : "formal"));
                    }}
                    className="px-sm py-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    {register === "formal" ? "Sie" : "du"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSpeed((s) => (s === 1.0 ? 0.8 : 1.0));
                  }}
                  className="px-sm py-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  {speed === 1.0 ? "1.0x" : "0.8x"}
                </button>
              </div>
            </div>

            {/* Audio Player */}
            <div className="p-lg rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex items-center gap-md">
              <button
                type="button"
                onClick={handlePlayAudio}
                aria-label="Putar audio bahasa Jerman"
                className="w-11 h-11 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0 hover:opacity-95"
              >
                <span className="material-symbols-outlined text-[22px]">
                  {isPlaying ? "graphic_eq" : "play_arrow"}
                </span>
              </button>

              <div className="flex-1 flex items-center gap-1 h-8" aria-hidden="true">
                {[3, 5, 7, 4, 6, 8, 5, 3, 6, 4, 5, 2].map((h, i) => (
                  <span
                    key={i}
                    className={`w-1 rounded-full transition-all ${
                      isPlaying
                        ? "bg-light-primary dark:bg-dark-primary animate-pulse"
                        : i < 5
                        ? "bg-light-primary dark:bg-dark-primary"
                        : "bg-light-primary/40 dark:bg-dark-primary/40"
                    }`}
                    style={{ height: `${h * 4}px` }}
                  />
                ))}
              </div>

              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                {isPlaying ? "Putar..." : "TTS DE"}
              </span>
            </div>

            {/* Mode 1: Shadowing dengan Teks */}
            {mode === "shadow_text" && (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    „{register === "formal" ? currentFrame.formal : currentFrame.casual}“
                  </h2>
                  <p className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    Intonasi: {currentFrame.intonationMarked}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {currentFrame.meaningId}
                  </p>
                </div>

                <div className="p-md rounded-DEFAULT border border-amber-200 dark:border-dark-tertiary-container bg-light-tertiary-container/40 dark:bg-dark-tertiary-container/30 flex items-start gap-sm">
                  <span className="material-symbols-outlined text-[18px] text-light-on-tertiary-container dark:text-dark-on-tertiary-container shrink-0 mt-0.5">
                    record_voice_over
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-pretty">
                    <strong className="font-semibold">Fokus bunyi:</strong>{" "}
                    {currentFrame.phoneticTip}
                  </p>
                </div>
              </div>
            )}

            {/* Mode 2: Blind Shadowing */}
            {mode === "blind_shadow" && (
              <div className="p-lg rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col items-center text-center gap-xs">
                <span className="material-symbols-outlined text-[24px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  visibility_off
                </span>
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Teks Disembunyikan (Blind Mode)
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  Putar audio TTS di atas, lalu langsung tirukan intonasi dan ritmenya tanpa
                  membaca ({currentFrame.functionLabel}).
                </p>
              </div>
            )}

            {/* Mode 3: Audio Trigger / Refleks < 5 Detik */}
            {mode === "audio_trigger" && (
              <div className="flex flex-col gap-md">
                <div className="p-lg rounded-md border border-amber-200 dark:border-dark-tertiary-container bg-light-tertiary-container/40 dark:bg-dark-tertiary-container/30 flex items-center justify-between gap-md">
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-light-on-tertiary-container dark:text-dark-on-tertiary-container uppercase tracking-wider">
                      Audio Trigger • Tanpa Teks
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-pretty">
                      {triggerReadyAt
                        ? `Timer jalan! Jawab spontan: ${currentFrame.audioTriggerHintId}`
                        : "Tekan Putar Audio di atas, dengar pertanyaan Jerman, lalu langsung jawab < 5 dtk!"}
                    </p>
                  </div>
                  <span className="px-md py-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-amber-200 dark:border-dark-tertiary-container font-mono text-mono-md text-light-on-tertiary-container dark:text-dark-on-tertiary-container tabular-nums shrink-0">
                    {triggerReadyAt ? `${liveSeconds.toFixed(1)}s` : "< 5.0s"}
                  </span>
                </div>

                {/* 3-Zone Visual Bar */}
                <div className="flex flex-col gap-xs">
                  <div className="grid grid-cols-12 gap-1 h-2 rounded-full overflow-hidden">
                    <div className="col-span-5 bg-light-secondary dark:bg-dark-secondary rounded-l-full" />
                    <div className="col-span-4 bg-amber-200 dark:bg-dark-tertiary-container" />
                    <div className="col-span-3 bg-light-error-container dark:bg-dark-error-container rounded-r-full" />
                  </div>
                  <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>&lt; 5s Lulus</span>
                    <span>5–10s Mikir</span>
                    <span>&gt; 10s Gagal</span>
                  </div>
                </div>
              </div>
            )}

            {/* Mode 4: Mini Dictation */}
            {mode === "dictation" && (
              <div className="flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {currentDict.label} •{" "}
                    {currentDict.category === "spelling" ? "Ejaan Nama" : "Angka 0–20"}
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                    Soal {dictIdx + 1} / 10
                  </span>
                </div>

                {/* Dictation item pills */}
                <div className="flex items-center gap-xs overflow-x-auto pb-xs">
                  {BAB1_MINI_DICTATION.map((d, idx) => {
                    const done = reps.some((r) => r.item_id === d.id && r.passed);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setDictIdx(idx);
                          resetInteraction();
                        }}
                        className={`px-sm py-xs rounded-sm font-mono text-mono-sm shrink-0 border ${
                          idx === dictIdx
                            ? "border-light-primary dark:border-dark-primary bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                            : done
                            ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 text-light-on-secondary-container dark:text-dark-on-secondary-container"
                            : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        }`}
                      >
                        D{idx + 1}
                        {done ? "✓" : ""}
                      </button>
                    );
                  })}
                </div>

                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                  Putar audio di atas, lalu ketik ejaan atau angka yang kamu dengar:
                </p>

                <input
                  type="text"
                  value={dictInput}
                  onChange={(e) => setDictInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleDictationSubmit();
                  }}
                  placeholder={
                    currentDict.category === "spelling"
                      ? "Contoh: M-Ü-L-L-E-R atau MÜLLER"
                      : "Contoh: 0176 4829"
                  }
                  className="w-full px-lg py-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-mono text-[16px]"
                />

                <div className="flex items-center gap-xs">
                  {["Ä", "Ö", "Ü", "ß"].map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        playTap();
                        setDictInput((p) => p + ch);
                      }}
                      className="px-md py-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-mono-sm"
                    >
                      {ch}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDictationSubmit}
                  className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                >
                  <span className="font-label text-label-lg">
                    {submitting ? "Memeriksa..." : "Periksa Dikte"}
                  </span>
                </button>
              </div>
            )}

            {/* Voice + Fallback Text Action Area for Modes 1, 2, 3 */}
            {mode !== "dictation" && (
              <div className="flex flex-col gap-md pt-xs">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleMicToggle}
                  className={`w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md transition-opacity ${
                    speech.isListening
                      ? "bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error animate-pulse"
                      : "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {speech.isListening ? "stop_circle" : "mic"}
                  </span>
                  <span className="font-label text-label-lg">
                    {speech.isListening
                      ? "Berhenti & Evaluasi Suara"
                      : submitting
                      ? "Mengevaluasi..."
                      : "Rekam Setoran Suara"}
                  </span>
                </button>

                {/* Fallback / Manual STT Verification */}
                <div className="flex items-center gap-xs">
                  <input
                    type="text"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder={
                      speech.supported
                        ? "Transkrip suara / ketik manual jika mic tidak tersedia..."
                        : "Browser tidak dukung mic — ketik jawaban Jerman di sini..."
                    }
                    className="flex-1 px-md py-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-body text-[16px] text-light-on-surface dark:text-dark-on-surface"
                  />
                  <button
                    type="button"
                    disabled={submitting || !manualText.trim()}
                    onClick={handleManualOralSubmit}
                    className="px-md py-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-sm text-light-primary dark:text-dark-primary disabled:opacity-40"
                  >
                    Cek
                  </button>
                </div>

                {speech.error && (
                  <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {speech.error}
                  </p>
                )}
              </div>
            )}

            {/* Evaluation Feedback Card (Green / Yellow / Red) */}
            {evalResult && (
              <div
                className={`rounded-md p-md border flex flex-col gap-xs ${
                  evalResult.zone === "green"
                    ? "border-light-secondary dark:border-dark-secondary bg-light-secondary-container/35 dark:bg-dark-secondary-container/25"
                    : evalResult.zone === "yellow"
                    ? "border-amber-200 dark:border-dark-tertiary-container bg-light-tertiary-container/40 dark:bg-dark-tertiary-container/30"
                    : "border-light-error dark:border-dark-error bg-light-error-container/45 dark:bg-dark-error-container/30"
                }`}
              >
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    {evalResult.badgeText}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {evalResult.elapsedSec !== undefined
                      ? `${evalResult.elapsedSec.toFixed(1)} dtk • `
                      : ""}
                    {evalResult.score}%
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-pretty">
                  {evalResult.feedbackMsg}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (mode === "dictation") {
                      setDictIdx((i) => (i + 1) % BAB1_MINI_DICTATION.length);
                    } else {
                      setFrameIdx((i) => (i + 1) % BAB1_CORE_FRAMES.length);
                    }
                    resetInteraction();
                  }}
                  className="mt-xs w-full py-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  Lanjut Item Berikutnya →
                </button>
              </div>
            )}
          </article>
        </section>
      </main>

      {/* Sticky Bottom Summary Dock */}
      <footer className="fixed bottom-0 inset-x-0 z-30 max-w-md mx-auto border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 px-lg py-md flex items-center justify-between gap-md">
        {allDone ? (
          <Link
            href="/bab/1/stage-4"
            className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
          >
            <span className="font-label text-label-lg">
              Stage 3 Lulus! Lanjut ke Stage 4 (Boss Fight)
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
        ) : (
          <>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Target Buka Stage 4 (Boss Fight)
              </span>
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {oralPassedCount} / 36 Lisan • {dictPassedCount} / 10 Dikte
              </span>
            </div>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {stage3Pct}%
            </span>
          </>
        )}
      </footer>
    </div>
  );
}
