"use client";

import React, { useState } from "react";
import Link from "next/link";
import { playTap } from "@/lib/sfx";
import { FreeChatModal } from "@/components/FreeChatModal";

interface BottomNavProps {
  errorCount?: number;
}

export function BottomNav({ errorCount = 0 }: BottomNavProps) {
  const [toast, setToast] = useState<string | null>(null);
  const [freeChatOpen, setFreeChatOpen] = useState(false);

  const handlePhaseTwoClick = (label: string) => {
    playTap();
    setToast(`Menu "${label}" disiapkan untuk fase berikutnya — sekarang fokus Bab 1 dulu ya!`);
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <>
      <FreeChatModal open={freeChatOpen} onClose={() => setFreeChatOpen(false)} />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 inset-x-0 z-40 max-w-md mx-auto px-lg pointer-events-none"
        >
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-lg py-sm shadow-lg text-center font-body text-body-sm">
            {toast}
          </div>
        </div>
      )}

      <nav
        aria-label="Navigasi mobile"
        className="fixed bottom-0 inset-x-0 z-30 max-w-md mx-auto border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-xs py-xs grid grid-cols-5 items-center"
      >
        <Link
          href="/"
          aria-current="page"
          className="flex flex-col items-center justify-center gap-xs py-xs text-light-primary dark:text-dark-primary"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            space_dashboard
          </span>
          <span className="font-label text-label-sm">Beranda</span>
        </Link>

        <button
          type="button"
          onClick={() => handlePhaseTwoClick("Materi")}
          className="flex flex-col items-center justify-center gap-xs py-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            map
          </span>
          <span className="font-label text-label-sm">Materi</span>
        </button>

        <button
          type="button"
          onClick={() => handlePhaseTwoClick("Kalimat")}
          className="flex flex-col items-center justify-center gap-xs py-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            view_agenda
          </span>
          <span className="font-label text-label-sm">Kalimat</span>
        </button>

        <button
          type="button"
          onClick={() => handlePhaseTwoClick("Review")}
          className="relative flex flex-col items-center justify-center gap-xs py-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            history_edu
          </span>
          <span className="font-label text-label-sm">Review</span>
          {errorCount > 0 && (
            <span className="absolute top-0.5 right-3 inline-flex items-center justify-center min-w-4 h-4 px-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-mono-sm">
              {errorCount > 99 ? "99" : errorCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            playTap();
            setFreeChatOpen(true);
          }}
          className="flex flex-col items-center justify-center gap-xs py-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            headphones
          </span>
          <span className="font-label text-label-sm">Ngobrol</span>
        </button>
      </nav>
    </>
  );
}
