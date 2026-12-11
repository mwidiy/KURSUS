"use client";

import React, { useState } from "react";
import {
  BAB1_ALPHABET,
  BAB1_CORE_FRAMES,
  BAB1_GRAMMAR_BLOCKS,
  BAB1_NUMBERS_0_20,
} from "@/data/bab1";
import { speakGerman } from "@/lib/speech";

interface PatternSummaryModalProps {
  open: boolean;
  onClose: () => void;
}

export function PatternSummaryModal({ open, onClose }: PatternSummaryModalProps) {
  const [tab, setTab] = useState<"grammar" | "frames" | "slots">("grammar");

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center px-lg bg-light-on-surface/40 dark:bg-dark-surface-dim/75"
    >
      <div className="w-full max-w-md rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest shadow-lg flex flex-col max-h-[85vh]">
        <div className="px-xl py-lg border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-sm">
          <div>
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase tracking-wider">
              Ringkasan MVP • Bab 1
            </span>
            <h2
              id="summary-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Guten Tag!
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ringkasan"
            className="w-8 h-8 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="px-xl pt-md">
          <div className="grid grid-cols-3 gap-xs p-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => setTab("grammar")}
              className={`py-xs px-xs rounded-DEFAULT font-label text-label-sm ${
                tab === "grammar"
                  ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                  : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              3 Grammar
            </button>
            <button
              type="button"
              onClick={() => setTab("frames")}
              className={`py-xs px-xs rounded-DEFAULT font-label text-label-sm ${
                tab === "frames"
                  ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                  : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              12 Frames
            </button>
            <button
              type="button"
              onClick={() => setTab("slots")}
              className={`py-xs px-xs rounded-DEFAULT font-label text-label-sm ${
                tab === "slots"
                  ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm"
                  : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              Alfabet & 0–20
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-xl flex flex-col gap-md">
          {tab === "grammar" &&
            BAB1_GRAMMAR_BLOCKS.map((b) => (
              <div
                key={b.code}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-md flex flex-col gap-xs"
              >
                <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                  Blok {b.code}
                </span>
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {b.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {b.ruleDescription}
                </p>
                <div className="flex flex-col gap-xs pt-xs">
                  {b.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-body-sm font-body px-sm py-xs rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
                    >
                      <span>{ex.sentence}</span>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        {ex.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

          {tab === "frames" &&
            BAB1_CORE_FRAMES.map((f) => (
              <div
                key={f.id}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-md flex flex-col gap-xs"
              >
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    {f.number} • {f.functionLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakGerman(f.formal)}
                    className="inline-flex items-center gap-xs px-sm py-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-sm text-light-primary dark:text-dark-primary"
                  >
                    <span className="material-symbols-outlined text-[14px]">volume_up</span>
                    Dengar
                  </button>
                </div>
                <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  <strong>Santai (du):</strong> {f.casual}
                </p>
                <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  <strong>Formal (Sie):</strong> {f.formal}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {f.meaningId}
                </p>
              </div>
            ))}

          {tab === "slots" && (
            <div className="flex flex-col gap-lg">
              <div>
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-sm">
                  Alfabet Jerman (Ketuk untuk dengar)
                </h3>
                <div className="grid grid-cols-5 gap-xs">
                  {BAB1_ALPHABET.map((a) => (
                    <button
                      key={a.letter}
                      type="button"
                      onClick={() => speakGerman(a.letter)}
                      className="p-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col items-center hover:border-light-primary dark:hover:border-dark-primary"
                    >
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {a.letter}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {a.sound}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-sm">
                  Angka 0–20
                </h3>
                <div className="grid grid-cols-3 gap-xs">
                  {BAB1_NUMBERS_0_20.map((n) => (
                    <button
                      key={n.num}
                      type="button"
                      onClick={() => speakGerman(n.de)}
                      className="px-sm py-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-between hover:border-light-primary dark:hover:border-dark-primary"
                    >
                      <span className="font-mono text-mono-sm font-semibold text-light-primary dark:text-dark-primary">
                        {n.num}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {n.de}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
