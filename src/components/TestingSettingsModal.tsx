"use client";

import React, { useEffect, useState } from "react";
import { ProgressPayload } from "@/types/progress";
import { isSfxEnabled, playTap, setSfxEnabled } from "@/lib/sfx";
import { isAutoVoiceEnabled, setAutoVoiceEnabled } from "@/lib/speech";

interface TestingSettingsModalProps {
  open: boolean;
  onClose: () => void;
  progress: ProgressPayload | null;
  onUpdated: (next: ProgressPayload) => void;
}

export function TestingSettingsModal({
  open,
  onClose,
  progress,
  onUpdated,
}: TestingSettingsModalProps) {
  const [nameInput, setNameInput] = useState(progress?.profile.display_name || "Basong");
  const [busy, setBusy] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [autoVoiceOn, setAutoVoiceOn] = useState(true);

  useEffect(() => {
    setSfxOn(isSfxEnabled());
    setAutoVoiceOn(isAutoVoiceEnabled());
  }, [open]);

  if (!open || !progress) return null;

  const patchProgress = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data);
      }
    } finally {
      setBusy(false);
    }
  };

  const bypassOn = progress.profile.dev_bypass_cooling;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center px-lg bg-light-on-surface/40 dark:bg-dark-surface-dim/75"
    >
      <div className="w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-xl flex flex-col gap-lg shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase tracking-wider">
              Pengaturan & Mode Testing
            </span>
            <h2
              id="settings-modal-title"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Profil & Kontrol Pipeline
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Display Name */}
        <div className="flex flex-col gap-xs">
          <label
            htmlFor="profile-name-input"
            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            Nama Panggilan
          </label>
          <div className="flex gap-xs">
            <input
              id="profile-name-input"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 px-md py-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-body text-[16px] text-light-on-surface dark:text-dark-on-surface"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                playTap();
                patchProgress({ display_name: nameInput });
              }}
              className="px-md py-sm rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
            >
              Simpan
            </button>
          </div>
        </div>

        {/* Audio & Haptic Preferences */}
        <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Efek Suara (SFX)
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Suara pop, chime benar, &amp; getar HP saat latihan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                setSfxEnabled(next);
                if (next) playTap();
              }}
              className={`px-md py-xs rounded-full font-label text-label-sm shrink-0 ${
                sfxOn
                  ? "bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
                  : "border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              {sfxOn ? "ON" : "OFF"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-sm pt-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Suara Kata &amp; Kalimat Otomatis
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ucapkan kata Jerman saat memilih chip/cek jawaban.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !autoVoiceOn;
                setAutoVoiceOn(next);
                setAutoVoiceEnabled(next);
                playTap();
              }}
              className={`px-md py-xs rounded-full font-label text-label-sm shrink-0 ${
                autoVoiceOn
                  ? "bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
                  : "border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              {autoVoiceOn ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        {/* Mode Testing: Cooling Bypass + Quick Stage Unlock */}
        <div className="rounded-md border border-amber-200 dark:border-dark-tertiary-container bg-light-tertiary-container/35 dark:bg-dark-tertiary-container/25 p-md flex flex-col gap-md">
          <div className="flex items-start justify-between gap-sm">
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Mode Testing (Buka Jeda 24 Jam)
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Buka kunci Cooling Period 24 jam & lompat stage untuk uji fitur langsung.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => patchProgress({ dev_bypass_cooling: !bypassOn })}
              aria-pressed={bypassOn}
              className={`px-md py-xs rounded-full font-label text-label-sm shrink-0 transition-colors ${
                bypassOn
                  ? "bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
                  : "border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              {bypassOn ? "AKTIF" : "MATI"}
            </button>
          </div>

          {bypassOn && (
            <div className="flex flex-col gap-xs pt-xs border-t border-amber-200/70 dark:border-dark-tertiary-container">
              <span className="font-label text-label-sm text-light-on-tertiary-container dark:text-dark-on-tertiary-container">
                Buka Cepat Stage Bab 1 (Khusus Testing):
              </span>
              <div className="grid grid-cols-3 gap-xs">
                {[2, 3, 4].map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() => patchProgress({ action: "unlock_stage", stage: st })}
                    className="py-xs px-sm rounded-sm border border-amber-200 dark:border-dark-tertiary-container bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary"
                  >
                    Buka Stage {st}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Reset Bab 1 */}
        <div className="pt-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Ulangi semua progress Bab 1
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => patchProgress({ action: "reset_bab1" })}
            className="px-md py-xs rounded-sm border border-light-error dark:border-dark-error text-light-error dark:text-dark-error font-label text-label-sm hover:bg-light-error-container/30"
          >
            Reset Bab 1
          </button>
        </div>
      </div>
    </div>
  );
}
