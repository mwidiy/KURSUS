"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "@/components/ThemeProvider";
import { BottomNav } from "@/components/BottomNav";
import { QuickSearchModal } from "@/components/QuickSearchModal";
import { PatternSummaryModal } from "@/components/PatternSummaryModal";
import { TestingSettingsModal } from "@/components/TestingSettingsModal";
import { isSfxEnabled, playTap, setSfxEnabled } from "@/lib/sfx";
import { ProgressPayload } from "@/types/progress";

function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function DashboardPage() {
  const { theme, toggleTheme } = useTheme();
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [sfxOn, setSfxOn] = useState(true);

  useEffect(() => {
    setSfxOn(isSfxEnabled());
  }, []);

  const loadProgress = async () => {
    try {
      const res = await fetch("/api/progress", { cache: "no-store" });
      if (res.ok) {
        const data: ProgressPayload = await res.json();
        setProgress(data);
        setCountdown(data.coolingRemainingSeconds ?? 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProgress();
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const chapter = progress?.chapter;
  const pct = progress?.percentages ?? {
    stage1Pct: 0,
    stage2Pct: 0,
    stage3Pct: 0,
    stage4Pct: 0,
  };

  const stages = [
    {
      num: 1,
      title: "1. Pola & Grammar",
      href: "/bab/1/stage-1",
      status: chapter?.stage1_status ?? "active",
      percent: pct.stage1Pct,
      ctaLabel: "Lanjutkan Stage 1: Pola & Grammar",
      startLabel: "Mulai Stage 1: Pola & Grammar",
    },
    {
      num: 2,
      title: "2. Rakit Kalimat (Drill)",
      href: "/bab/1/stage-2",
      status: chapter?.stage2_status ?? "locked",
      percent: pct.stage2Pct,
      ctaLabel: "Lanjutkan Stage 2: Slot Drill",
      startLabel: "Mulai Stage 2: Slot Drill",
    },
    {
      num: 3,
      title: "3. Listening & Shadowing",
      href: "/bab/1/stage-3",
      status: chapter?.stage3_status ?? "locked",
      percent: pct.stage3Pct,
      ctaLabel: "Lanjutkan Stage 3: Setoran Suara",
      startLabel: "Mulai Stage 3: Setoran Suara",
    },
    {
      num: 4,
      title: "4. Boss Fight: Roleplay",
      href: "/bab/1/stage-4",
      status: chapter?.stage4_status ?? "locked",
      percent: pct.stage4Pct,
      ctaLabel: "Masuk Stage 4: Boss Fight",
      startLabel: "Masuk Stage 4: Boss Fight",
    },
  ];

  const activeStage =
    stages.find((s) => s.status === "active") ??
    (chapter?.chapter_completed ? stages[3] : stages[0]);

  const activeCtaText = chapter?.chapter_completed
    ? "Bab 1 Lulus! Review Boss Fight"
    : activeStage.percent > 0
    ? activeStage.ctaLabel
    : activeStage.startLabel;

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto pb-24">
      {/* Mobile Top App Bar */}
      <header className="sticky top-0 z-20 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 px-lg py-md flex items-center justify-between gap-sm">
        <Link
          href="/"
          className="flex items-center gap-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-DEFAULT"
        >
          <span className="w-8 h-8 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              menu_book
            </span>
          </span>
          <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tracking-tight">
            LernRaum A1
          </span>
        </Link>

        <div className="flex items-center gap-xs">
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <span
              className={`w-2 h-2 rounded-full ${
                progress?.profile.dev_bypass_cooling
                  ? "bg-amber-500"
                  : "bg-light-secondary dark:bg-dark-secondary"
              }`}
            />
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {progress?.profile.dev_bypass_cooling ? "Testing Mode" : "A1 • Fase 1"}
            </span>
          </span>

          <button
            type="button"
            onClick={() => {
              const next = !sfxOn;
              setSfxOn(next);
              setSfxEnabled(next);
              if (next) playTap();
            }}
            aria-label={sfxOn ? "Matikan efek suara" : "Aktifkan efek suara"}
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {sfxOn ? "volume_up" : "volume_off"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTap();
              setSearchOpen(true);
            }}
            aria-label="Cari kalimat inti atau aturan grammar"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              search
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTap();
              setSettingsOpen(true);
            }}
            aria-label="Pengaturan & Mode Testing"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              tune
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTap();
              toggleTheme();
            }}
            aria-label="Ubah mode tampilan terang atau gelap"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {theme === "dark" ? "light_mode" : "dark_mode"}
            </span>
          </button>
        </div>
      </header>

      {/* Main Mobile Content */}
      <main className="flex-1 px-lg py-xl flex flex-col gap-xl">
        {/* Greeting & Phrase of the Day */}
        <section aria-label="Sambutan" className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Hallo, {progress?.profile.display_name ?? "Basong"}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            <span className="italic text-light-on-surface dark:text-dark-on-surface">
              Übung macht den Meister
            </span>{" "}
            — Latihan membuat mahir
          </p>
        </section>

        {/* Hero Section: Current Active Chapter Card */}
        <section aria-labelledby="active-chapter-title">
          <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-lg">
            <div className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="inline-flex items-center px-md py-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                  <span className="font-label text-label-sm uppercase tracking-wider">
                    FASE 1: SURVIVAL &amp; STRUKTUR DASAR
                  </span>
                </span>
                {chapter?.chapter_completed && (
                  <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm">
                    <span className="material-symbols-outlined text-[14px]">verified</span>
                    Lulus
                  </span>
                )}
              </div>

              <h2
                id="active-chapter-title"
                className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface text-balance"
              >
                Bab 1: Guten Tag!
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Target MVP: Kenalan formal/santai, ngeja alfabet, angka 0–20, hukum posisi kata
                kerja ke-2.
              </p>
            </div>

            {/* Compact 4-Stage Learning Pipeline */}
            <div className="flex flex-col gap-sm pt-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              {loading ? (
                <div className="py-lg text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Memuat progress Bab 1...
                </div>
              ) : (
                stages.map((st) => {
                  const isCompleted = st.status === "completed";
                  const isActive = st.status === "active";
                  const isCooling = st.num === 4 && isActive && countdown > 0;

                  if (isCompleted) {
                    return (
                      <Link
                        key={st.num}
                        href={st.href}
                        className="flex items-center justify-between gap-md px-md py-sm rounded-DEFAULT border border-light-secondary-container dark:border-dark-secondary-container bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 hover:opacity-90 transition-opacity"
                      >
                        <div className="flex items-center gap-sm min-w-0">
                          <span className="w-6 h-6 rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary inline-flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              check
                            </span>
                          </span>
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {st.title}
                          </span>
                        </div>
                        <span className="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container shrink-0">
                          Selesai
                        </span>
                      </Link>
                    );
                  }

                  if (isActive) {
                    return (
                      <Link
                        key={st.num}
                        href={st.href}
                        className="flex flex-col gap-xs px-md py-sm rounded-DEFAULT border border-light-primary dark:border-dark-primary bg-light-primary-container/50 dark:bg-dark-primary-container/40 hover:opacity-95 transition-opacity"
                      >
                        <div className="flex items-center justify-between gap-md">
                          <div className="flex items-center gap-sm min-w-0">
                            <span className="w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0 font-mono text-mono-sm tabular-nums">
                              {st.num}
                            </span>
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {st.title}
                            </span>
                          </div>
                          {isCooling ? (
                            <span className="font-mono text-mono-sm text-light-on-tertiary-container dark:text-dark-on-tertiary-container tabular-nums shrink-0">
                              Jeda {formatCountdown(countdown)}
                            </span>
                          ) : (
                            <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums shrink-0">
                              {st.percent}%
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                          <div
                            className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-surface-enter"
                            style={{ width: `${st.percent}%` }}
                          />
                        </div>
                      </Link>
                    );
                  }

                  return (
                    <div
                      key={st.num}
                      className="flex items-center justify-between gap-md px-md py-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container opacity-85"
                    >
                      <div className="flex items-center gap-sm min-w-0">
                        <span className="w-6 h-6 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            lock
                          </span>
                        </span>
                        <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {st.title}
                        </span>
                      </div>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        Terkunci
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Hero Actions */}
            <footer className="flex flex-col gap-sm pt-xs">
              <Link
                href={activeStage.href}
                className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-95 transition-opacity duration-state-change ease-state-change"
              >
                <span className="font-label text-label-lg">{activeCtaText}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  setSummaryOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-sm px-lg py-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change"
              >
                <span className="font-label text-label-lg">Lihat Ringkasan Pola</span>
              </button>
            </footer>
          </article>
        </section>

        {/* Compact MVP Bab 1 Snapshot */}
        <section aria-label="Status MVP Bab 1" className="grid grid-cols-2 gap-sm">
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-md flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tier Drill (Stage 2)
            </span>
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {(progress?.stage2Meta?.tier1_completed ? 1 : 0) +
                (progress?.stage2Meta?.tier2_completed ? 1 : 0) +
                (progress?.stage2Meta?.tier3_completed ? 1 : 0)}{" "}
              / 3 Tier Lulus
            </span>
          </div>
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-md flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Setoran &amp; Dikte (Stage 3)
            </span>
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {(progress?.stage3Reps ?? []).filter((r) => r.passed).length} / 46 Selesai
            </span>
          </div>
        </section>
      </main>

      <BottomNav errorCount={progress?.errorCount ?? 0} />

      <QuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <PatternSummaryModal open={summaryOpen} onClose={() => setSummaryOpen(false)} />
      <TestingSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        progress={progress}
        onUpdated={(next) => {
          setProgress(next);
          setCountdown(next.coolingRemainingSeconds ?? 0);
        }}
      />
    </div>
  );
}
