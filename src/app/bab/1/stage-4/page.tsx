"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BAB1_STAGE4_SCENARIOS } from "@/data/bab1";
import { useTheme } from "@/components/ThemeProvider";
import {
  playCurveballAlert,
  playLevelComplete,
  playMessagePop,
  playMicStart,
  playMicStop,
  playTap,
  playWrong,
} from "@/lib/sfx";
import {
  isAutoVoiceEnabled,
  setAutoVoiceEnabled,
  speakGerman,
  useGermanSpeechRecognition,
} from "@/lib/speech";
import { ProgressPayload, Stage4SessionData } from "@/types/progress";

function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Stage4Page() {
  const { theme, toggleTheme } = useTheme();
  const speech = useGermanSpeechRecognition();

  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [scenario, setScenario] = useState<"formal" | "casual">("formal");
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoVoice, setAutoVoice] = useState(true);

  useEffect(() => {
    setAutoVoice(isAutoVoiceEnabled());
  }, []);

  const loadProgress = async () => {
    const res = await fetch("/api/progress", { cache: "no-store" });
    if (res.ok) {
      const data: ProgressPayload = await res.json();
      setProgress(data);
      setCountdown(data.coolingRemainingSeconds ?? 0);
    }
  };

  useEffect(() => {
    loadProgress();
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [countdown]);

  useEffect(() => {
    if (speech.transcript) {
      setChatInput(speech.transcript);
    }
  }, [speech.transcript]);

  const activeCfg = BAB1_STAGE4_SCENARIOS[scenario];
  const activeSession: Stage4SessionData | undefined = progress?.stage4Sessions.find(
    (s) => s.scenario === scenario
  );
  const formalPassed = progress?.stage4Sessions.some(
    (s) => s.scenario === "formal" && s.status === "passed"
  );
  const casualPassed = progress?.stage4Sessions.some(
    (s) => s.scenario === "casual" && s.status === "passed"
  );

  const isBypass = Boolean(progress?.profile.dev_bypass_cooling);
  const isCoolingLocked = countdown > 0 && !isBypass;

  const handleEnableTestingBypass = async () => {
    const res = await fetch("/api/progress", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dev_bypass_cooling: true }),
    });
    if (res.ok) {
      const data: ProgressPayload = await res.json();
      setProgress(data);
      setCountdown(data.coolingRemainingSeconds ?? 0);
    }
  };

  const handleSendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? chatInput).trim();
    if (!text || sending) return;
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/stage4/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, message: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengirim pesan.");
        return;
      }
      setChatInput("");
      speech.reset();
      await loadProgress();

      const lastMsg = Array.isArray(data.messages)
        ? data.messages[data.messages.length - 1]
        : null;
      if (lastMsg?.role === "ai" && lastMsg.text) {
        if (lastMsg.isCurveball) {
          playCurveballAlert();
        } else {
          playMessagePop();
        }
        if (autoVoice) {
          setTimeout(() => speakGerman(lastMsg.text), 260);
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleEvaluate = async () => {
    setEvaluating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/stage4/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Belum bisa evaluasi.");
        return;
      }
      await loadProgress();
      setEvalModalOpen(true);
      if (data.evaluation?.passed) {
        playLevelComplete();
      } else {
        playWrong();
      }
    } finally {
      setEvaluating(false);
    }
  };

  const handleResetScenario = async () => {
    await fetch("/api/stage4/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario }),
    });
    setEvalModalOpen(false);
    await loadProgress();
  };

  const messages = activeSession?.messages ?? [
    {
      role: "ai" as const,
      text: activeCfg.openingMessage,
      isCurveball: false,
      timestamp: "",
    },
  ];
  const checklist = activeSession?.mission_checklist ?? {};
  const completedMissionsCount = activeCfg.missions.filter((m) =>
    Boolean(checklist[m.key])
  ).length;
  const turnCount = activeSession?.turn_count ?? 0;

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto pb-36">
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
              Stage 4 • Boss Fight
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Giliran {turnCount} / 8 • Tanpa Hint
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
            style={{ width: `${Math.min(100, Math.max(10, (turnCount / 7) * 100))}%` }}
          />
        </div>
      </header>

      <main className="flex-1 px-lg py-lg flex flex-col gap-lg">
        {/* Cooling Period Gate */}
        {isCoolingLocked ? (
          <section className="rounded-lg border border-amber-200 dark:border-dark-tertiary-container bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col items-center text-center gap-md">
            <span className="w-12 h-12 rounded-full bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]">schedule</span>
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Cooling Period 24 Jam Aktif
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Untuk memastikan pola Bab 1 sudah masuk ke <em>long-term memory</em> (bukan sekadar
              ingatan sesaat), Boss Fight idealnya dibuka setelah jeda 24 jam.
            </p>
            <div className="px-xl py-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
              {formatCountdown(countdown)}
            </div>
            <button
              type="button"
              onClick={handleEnableTestingBypass}
              className="w-full py-md px-lg rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg"
            >
              Aktifkan Mode Testing (Buka Jeda 24 Jam)
            </button>
          </section>
        ) : (
          <>
            {/* Scenario Switcher */}
            <section aria-label="Pilih skenario roleplay">
              <div
                role="tablist"
                className="grid grid-cols-2 gap-xs p-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                {(["formal", "casual"] as const).map((sc) => {
                  const cfg = BAB1_STAGE4_SCENARIOS[sc];
                  const passed = sc === "formal" ? formalPassed : casualPassed;
                  return (
                    <button
                      key={sc}
                      role="tab"
                      type="button"
                      aria-selected={scenario === sc}
                      onClick={() => {
                        playTap();
                        setScenario(sc);
                      }}
                      className={`px-sm py-sm rounded-DEFAULT text-center transition-colors ${
                        scenario === sc
                          ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                          : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      }`}
                    >
                      <span className="font-label text-label-sm">
                        {cfg.tabLabel} {passed ? "✓" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Cooling & Pass Threshold Strip */}
            <section className="flex items-center justify-between gap-sm px-md py-sm rounded-md border border-light-secondary-container dark:border-dark-secondary-container bg-light-secondary-container/35 dark:bg-dark-secondary-container/25">
              <div className="flex items-center gap-xs min-w-0">
                <span className="material-symbols-outlined text-[16px] text-light-secondary dark:text-dark-secondary shrink-0">
                  {isBypass ? "science" : "schedule"}
                </span>
                <span className="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                  {isBypass ? "Mode Testing Aktif (Jeda Dibuka)" : "Jeda 24 Jam Terpenuhi"}
                </span>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                Lulus ≥ 85%
              </span>
            </section>

            {/* Compact MVP Mission Checklist Card */}
            <section>
              <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-lg flex flex-col gap-sm">
                <div className="flex items-center justify-between gap-sm">
                  <h2 className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Checklist Misi MVP •{" "}
                    <span className="text-light-primary dark:text-dark-primary">
                      {activeCfg.title}
                    </span>
                  </h2>
                  <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                    {completedMissionsCount} / {activeCfg.missions.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-xs">
                  {activeCfg.missions.map((m) => {
                    const done = Boolean(checklist[m.key]);
                    return (
                      <div
                        key={m.key}
                        className={`flex items-center gap-xs px-sm py-xs rounded-sm ${
                          done
                            ? "bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 text-light-on-secondary-container dark:text-dark-on-secondary-container"
                            : m.isCurveball
                            ? "bg-light-tertiary-container/50 dark:bg-dark-tertiary-container/35 text-light-on-tertiary-container dark:text-dark-on-tertiary-container"
                            : "bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          {done
                            ? "check_circle"
                            : m.isCurveball
                            ? "bolt"
                            : "radio_button_unchecked"}
                        </span>
                        <span className="font-body text-body-sm">{m.label}</span>
                      </div>
                    );
                  })}
                </div>
              </article>
            </section>

            {/* Live Roleplay Transcript */}
            <section aria-label="Transkrip percakapan roleplay" className="flex flex-col gap-md">
              {messages.map((msg, idx) =>
                msg.role === "ai" ? (
                  <div key={idx} className="flex flex-col items-start gap-xs max-w-[90%]">
                    <div className="flex items-center gap-xs">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {idx === 0 ? activeCfg.personaRole : activeCfg.personaName}
                      </span>
                      {msg.isCurveball && (
                        <span className="inline-flex items-center px-sm py-0.5 rounded-full bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container font-label text-label-sm">
                          Curveball
                        </span>
                      )}
                    </div>
                    <div
                      className={`rounded-lg rounded-tl-sm border p-lg flex items-start gap-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest ${
                        msg.isCurveball
                          ? "border-amber-200 dark:border-dark-tertiary-container"
                          : "border-light-outline-variant dark:border-dark-outline-variant"
                      }`}
                    >
                      <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                        „{msg.text}“
                      </p>
                      <button
                        type="button"
                        onClick={() => speakGerman(msg.text)}
                        aria-label="Putar ulang audio"
                        className="w-7 h-7 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]">volume_up</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div key={idx} className="flex flex-col items-end gap-xs self-end max-w-[88%]">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {progress?.profile.display_name ?? "Basong"}
                    </span>
                    <div className="rounded-lg rounded-tr-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary p-lg">
                      <p className="font-body text-body-md text-pretty">„{msg.text}“</p>
                    </div>
                  </div>
                )
              )}
            </section>

            {errorMsg && (
              <div className="p-md rounded-md border border-light-error dark:border-dark-error bg-light-error-container/40 dark:bg-dark-error-container/30 font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                {errorMsg}
              </div>
            )}

            {/* Evaluation & Reset Triggers */}
            <section className="flex gap-sm pt-xs">
              <button
                type="button"
                onClick={handleResetScenario}
                className="px-md py-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Ulangi Skenario
              </button>
              <button
                type="button"
                disabled={evaluating || turnCount < 3}
                onClick={handleEvaluate}
                className="flex-1 inline-flex items-center justify-center gap-sm px-lg py-sm rounded-md border border-light-primary dark:border-dark-primary bg-light-primary-container/50 dark:bg-dark-primary-container/40 text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md disabled:opacity-40"
              >
                <span className="material-symbols-outlined text-[18px]">fact_check</span>
                <span>
                  {evaluating
                    ? "Mengaudit Transkrip..."
                    : turnCount < 3
                    ? `Evaluasi Akhir (Min. 3 giliran)`
                    : "Selesaikan & Evaluasi Skenario"}
                </span>
              </button>
            </section>
          </>
        )}
      </main>

      {/* Bottom Dual Voice / Text Response Dock */}
      {!isCoolingLocked && (
        <footer className="fixed bottom-0 inset-x-0 z-30 max-w-md mx-auto border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 px-lg py-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Mode Ujian • Hint Dimatikan
            </span>
            <div className="flex items-center gap-xs">
              <button
                type="button"
                onClick={() => {
                  const next = !autoVoice;
                  setAutoVoice(next);
                  setAutoVoiceEnabled(next);
                  playTap();
                }}
                className={`px-sm py-0.5 rounded-full font-label text-label-sm border ${
                  autoVoice
                    ? "border-light-primary dark:border-dark-primary bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                    : "border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                }`}
              >
                {autoVoice ? "Suara AI: ON" : "Suara AI: OFF"}
              </button>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                {activeSession?.grammar_accuracy !== null &&
                activeSession?.grammar_accuracy !== undefined
                  ? `${activeSession.grammar_accuracy}%`
                  : "≥ 85%"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-sm">
            <button
              type="button"
              disabled={sending}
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
              className={`inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-md transition-opacity ${
                speech.isListening
                  ? "bg-light-error text-light-on-error animate-pulse"
                  : "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">mic</span>
            </button>

            <input
              type="text"
              value={chatInput}
              disabled={sending}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSendMessage();
              }}
              placeholder="Balas dalam bahasa Jerman..."
              className="flex-1 min-w-0 px-md py-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-[16px]"
            />

            <button
              type="button"
              disabled={sending || !chatInput.trim()}
              onClick={() => handleSendMessage()}
              aria-label="Kirim jawaban"
              className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary disabled:opacity-40"
            >
              <span className="material-symbols-outlined text-[20px]">
                {sending ? "hourglass_top" : "arrow_upward"}
              </span>
            </button>
          </div>
        </footer>
      )}

      {/* End-of-Session Evaluation Modal */}
      {evalModalOpen && activeSession?.evaluation && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEvalModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center px-lg bg-light-on-surface/40 dark:bg-dark-surface-dim/75"
        >
          <div className="w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-lg shadow-lg max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <span
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 ${
                    activeSession.evaluation.passed
                      ? "bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container"
                      : "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {activeSession.evaluation.passed ? "verified" : "error"}
                  </span>
                </span>
                <div>
                  <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    {activeSession.evaluation.passed
                      ? "Skenario Lulus!"
                      : "Perlu Ulang Skenario"}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {activeCfg.title} ({activeCfg.register})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEvalModalOpen(false)}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-sm p-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm">Checklist Misi MVP</span>
                <span className="font-mono text-mono-md tabular-nums">
                  {activeSession.evaluation.missionsCount} /{" "}
                  {activeSession.evaluation.missionsTotal}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm">Akurasi Grammar &amp; V2</span>
                <span className="font-mono text-mono-md tabular-nums">
                  {activeSession.evaluation.grammarAccuracy}% (≥ 85%)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm">Curveball Ejaan</span>
                <span className="font-label text-label-sm">
                  {activeSession.evaluation.curveballPassed ? "Lulus" : "Belum Lulus"}
                </span>
              </div>
            </div>

            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {activeSession.evaluation.summaryId}
            </p>

            {activeSession.evaluation.mistakes?.length > 0 && (
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Catatan Perbaikan:
                </span>
                <ul className="list-disc pl-lg font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-col gap-xs">
                  {activeSession.evaluation.mistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {progress?.chapter.chapter_completed ? (
              <Link
                href="/"
                className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg"
              >
                <span>Bab 1 Tamat! Kembali ke Dashboard</span>
                <span className="material-symbols-outlined text-[18px]">verified</span>
              </Link>
            ) : activeSession.evaluation.passed ? (
              <button
                type="button"
                onClick={() => {
                  setScenario(scenario === "formal" ? "casual" : "formal");
                  setEvalModalOpen(false);
                }}
                className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg"
              >
                <span>
                  Lanjut Skenario{" "}
                  {scenario === "formal" ? "2. Santai (du)" : "1. Formal (Sie)"}
                </span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetScenario}
                className="w-full py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg"
              >
                Ulangi Skenario Ini
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
