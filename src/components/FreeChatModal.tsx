"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { speakGerman, stopGermanAudio, useGermanSpeechRecognition } from "@/lib/speech";

interface Msg {
  role: "user" | "ai";
  text: string;
}

interface FreeChatModalProps {
  open: boolean;
  onClose: () => void;
}

export function FreeChatModal({ open, onClose }: FreeChatModalProps) {
  const speech = useGermanSpeechRecognition();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [inputText, setInputText] = useState("");
  const [showText, setShowText] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Scroll ke bawah saat pesan baru
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Hentikan audio saat modal ditutup
  useEffect(() => {
    if (!open) {
      stopGermanAudio();
      speech.stop();
    }
  }, [open, speech]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      const userMsg: Msg = { role: "user", text: trimmed };
      const updatedMsgs = [...messages, userMsg];
      setMessages(updatedMsgs);
      setInputText("");
      speech.reset();
      setLoading(true);

      try {
        const res = await fetch("/api/chat-free", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: updatedMsgs.map((m) => ({
              role: m.role === "ai" ? "assistant" : "user",
              content: m.text,
            })),
          }),
        });
        const data = await res.json();
        if (res.ok && data.reply) {
          const aiMsg: Msg = { role: "ai", text: data.reply };
          setMessages((prev) => [...prev, aiMsg]);
          // Ucapkan langsung pakai Indonesian TTS (via /api/tts fallback ke SpeechSynthesis)
          speakWithId(data.reply);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          { role: "ai", text: "Aduh, koneksinya putus sebentar. Coba lagi ya!" },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [messages, loading, speech]
  );

  // TTS Indonesian: gunakan browser SpeechSynthesis langsung (lebih natural untuk ID)
  const speakWithId = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "id-ID";
    utter.rate = 1.05;
    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith("id"));
    if (idVoice) utter.voice = idVoice;
    window.speechSynthesis.speak(utter);
  };

  const handleMic = () => {
    if (speech.isListening) {
      speech.stop();
    } else {
      speech.start((finalText) => {
        sendMessage(finalText);
      });
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ngobrol bebas"
      className="fixed inset-0 z-50 flex flex-col max-w-md mx-auto bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
    >
      {/* Header */}
      <header className="flex items-center justify-between px-lg py-md border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
        <div className="flex items-center gap-sm">
          <span className="w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">headphones</span>
          </span>
          <div>
            <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Ngobrol Bebas
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Bicara santai, topik bebas
            </p>
          </div>
        </div>
        <div className="flex items-center gap-xs">
          <button
            type="button"
            onClick={() => setShowText((v) => !v)}
            aria-label={showText ? "Sembunyikan teks" : "Tampilkan teks"}
            className="w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[18px]">
              {showText ? "subtitles_off" : "subtitles"}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      </header>

      {/* Transcript (opsional) */}
      <div className="flex-1 overflow-y-auto px-lg py-md flex flex-col gap-sm">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-md text-center">
            <span className="material-symbols-outlined text-[48px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              mic
            </span>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tekan tombol mic dan mulai ngobrol.
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-70">
              Topik bebas — cerita, tanya, curhat, apapun!
            </p>
          </div>
        )}

        {showText &&
          messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-md py-sm font-body text-body-md ${
                  m.role === "user"
                    ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary rounded-tr-sm"
                    : "bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-tl-sm border border-light-outline-variant dark:border-dark-outline-variant"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-lg rounded-tl-sm px-md py-sm bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="inline-flex gap-xs">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-2 h-2 rounded-full bg-light-on-surface-variant dark:bg-dark-on-surface-variant animate-bounce"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                ))}
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Footer: mic + input teks opsional */}
      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant px-lg py-md flex flex-col gap-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
        {/* Input teks (selalu tersedia untuk minta bantuan) */}
        <div className="flex items-center gap-sm">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") sendMessage(inputText);
            }}
            placeholder="Ketik kalau mau minta bantuan..."
            className="flex-1 px-md py-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-[16px]"
          />
          <button
            type="button"
            disabled={!inputText.trim() || loading}
            onClick={() => sendMessage(inputText)}
            className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]">send</span>
          </button>
        </div>

        {/* Tombol mic utama */}
        <button
          type="button"
          onClick={handleMic}
          disabled={loading}
          className={`w-full py-md rounded-md font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors disabled:opacity-40 ${
            speech.isListening
              ? "bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error animate-pulse"
              : "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          }`}
        >
          <span className="material-symbols-outlined text-[22px]">
            {speech.isListening ? "stop_circle" : "mic"}
          </span>
          {speech.isListening ? "Mendengarkan… (tap untuk kirim)" : "Bicara"}
        </button>

        {speech.error && (
          <p className="font-body text-body-sm text-light-error dark:text-dark-error text-center">
            {speech.error}
          </p>
        )}
      </footer>
    </div>
  );
}
