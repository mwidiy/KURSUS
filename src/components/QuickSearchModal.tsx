"use client";

import React, { useMemo, useState } from "react";
import { BAB1_CORE_FRAMES, BAB1_GRAMMAR_BLOCKS } from "@/data/bab1";
import { speakGerman } from "@/lib/speech";

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickSearchModal({ open, onClose }: QuickSearchModalProps) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const grammarItems = BAB1_GRAMMAR_BLOCKS.map((b) => ({
      id: b.code,
      title: b.title,
      subtitle: b.ruleDescription,
      tag: "Grammar",
      speakText: b.examples[0]?.sentence.replace(/^\d+\.\s*/, "") ?? "",
    }));
    const frameItems = BAB1_CORE_FRAMES.map((f) => ({
      id: f.id,
      title: `${f.formal} / ${f.casual}`,
      subtitle: `${f.functionLabel} — ${f.meaningId}`,
      tag: "Frame",
      speakText: f.formal,
    }));

    const all = [...grammarItems, ...frameItems];
    if (!q) return all.slice(0, 6);
    return all.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-lg bg-light-on-surface/40 dark:bg-dark-surface-dim/75"
    >
      <div className="w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest shadow-lg overflow-hidden">
        <div className="flex items-center gap-sm px-lg py-md border-b border-light-outline-variant dark:border-dark-outline-variant">
          <span
            className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
            aria-hidden="true"
          >
            search
          </span>
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari Core Frame atau grammar..."
            className="w-full bg-transparent border-0 focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-sm py-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            Tutup
          </button>
        </div>

        <div className="p-lg flex flex-col gap-sm max-h-[60vh] overflow-y-auto">
          <span
            id="search-modal-title"
            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            Rujukan Cepat • Bab 1
          </span>

          <div className="flex flex-col gap-xs">
            {results.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-sm">
                Tidak ada pola atau frame yang cocok.
              </p>
            ) : (
              results.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-sm px-md py-sm rounded-DEFAULT hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <div className="min-w-0">
                    <p className="font-body text-body-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {item.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {item.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-xs shrink-0">
                    {item.speakText && (
                      <button
                        type="button"
                        aria-label={`Putar ${item.title}`}
                        onClick={() => speakGerman(item.speakText)}
                        className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center text-light-primary dark:text-dark-primary"
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          volume_up
                        </span>
                      </button>
                    )}
                    <span
                      className={`font-label text-label-sm px-xs py-0.5 rounded-sm ${
                        item.tag === "Grammar"
                          ? "bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container"
                          : "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                      }`}
                    >
                      {item.tag}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
