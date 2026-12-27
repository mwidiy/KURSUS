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

type Tab = "santai" | "ausbildung";

/** Ucapkan teks dengan TTS Jerman */
function speakDe(text: string) {
  speakGerman(text, 1.0);
}

export function FreeChatModal({ open, onClose }: FreeChatModalProps) {
  const [tab, setTab] = useState<Tab>("santai");
  const speech = useGermanSpeechRecognition();

  // Santai state
  const [santaiMessages, setSantaiMessages] = useState<Msg[]>([]);
  const [santaiLoading, setSantaiLoading] = useState(false);

  // Ausbildung state
  const [ausMessages, setAusMessages] = useState<Msg[]>([]);
  const [ausLoading, setAusLoading] = useState(false);
  const [cvText, setCvText] = useState("");
  const [cvSubmitted, setCvSubmitted] = useState(false);

  const [inputText, setInputText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // PTT state
  const [pttState, setPttState] = useState<"idle" | "recording">("idle");
  const [pendingText, setPendingText] = useState("");

  const messages = tab === "santai" ? santaiMessages : ausMessages;
  const loading = tab === "santai" ? santaiLoading : ausLoading;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [santaiMessages, ausMessages]);

  useEffect(() => {
    if (!open) {
      stopGermanAudio();
      speech.stop();
      setPttState("idle");
      setPendingText("");
    }
  }, [open, speech]);

  useEffect(() => {
    speech.stop();
    setPttState("idle");
    setPendingText("");
    setInputText("");
  }, [tab]);

  const sendSantai = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || santaiLoading) return;
      const userMsg: Msg = { role: "user", text: trimmed };
      const updated = [...santaiMessages, userMsg];
      setSantaiMessages(updated);
      setInputText("");
      speech.reset();
      setSantaiLoading(true);
      try {
        const res = await fetch("/api/chat-free", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: updated.map((m) => ({
              role: m.role === "ai" ? "assistant" : "user",
              content: m.text,
            })),
          }),
        });
        const data = await res.json();
        if (res.ok && data.reply) {
          setSantaiMessages((prev) => [...prev, { role: "ai", text: data.reply }]);
          speakDe(data.reply);
        }
      } catch {
        setSantaiMessages((prev) => [
          ...prev,
          { role: "ai", text: "Entschuldigung, Verbindungsfehler. Bitte versuche es erneut!" },
        ]);
      } finally {
        setSantaiLoading(false);
      }
    },
    [santaiMessages, santaiLoading, speech]
  );

  const sendAusbildung = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || ausLoading) return;
      const userMsg: Msg = { role: "user", text: trimmed };
      const updated = [...ausMessages, userMsg];
      setAusMessages(updated);
      setInputText("");
      speech.reset();
      setAusLoading(true);
      try {
        const res = await fetch("/api/chat-interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: updated.map((m) => ({
              role: m.role === "ai" ? "assistant" : "user",
              content: m.text,
            })),
            cv: cvText,
          }),
        });
        const data = await res.json();
        if (res.ok && data.reply) {
          setAusMessages((prev) => [...prev, { role: "ai", text: data.reply }]);
          speakDe(data.reply);
        }
      } catch {
        setAusMessages((prev) => [
          ...prev,
          {
            role: "ai",
            text: "Entschuldigung, Verbindungsfehler. Bitte versuchen Sie es erneut.",
          },
        ]);
      } finally {
        setAusLoading(false);
      }
    },
    [ausMessages, ausLoading, cvText, speech]
  );

  const sendMessage = useCallback(
    (text: string) => {
      if (tab === "santai") sendSantai(text);
      else sendAusbildung(text);
    },
    [tab, sendSantai, sendAusbildung]
  );

  const handlePtt = () => {
    if (pttState === "idle") {
      setPendingText("");
      setPttState("recording");
      const lang = tab === "ausbildung" ? "de-DE" : "de-DE"; // keduanya Jerman
      speech.start((finalText: string) => {
        setPendingText(finalText);
        setPttState("idle");
      }, lang);
    } else {
      speech.stop();
      const textToSend = pendingText || speech.transcript;
      setPttState("idle");
      setPendingText("");
      if (textToSend.trim()) {
        sendMessage(textToSend);
      }
    }
  };

  if (!open) return null;

  const isAusbildung = tab === "ausbildung";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ngobrol"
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
              {isAusbildung ? "Simulasi Interview Ausbildung" : "Ngobrol Bahasa Jerman"}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isAusbildung
                ? "Latihan interview profesional Jerman"
                : "Percakapan santai dalam bahasa Jerman"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="w-9 h-9 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </header>

      {/* Tab Bar */}
      <div className="flex border-b border-light-outline-variant dark:border-dark-outline-variant">
        <button
          type="button"
          onClick={() => setTab("santai")}
          className={`flex-1 py-sm font-label text-label-md transition-colors ${
            tab === "santai"
              ? "border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary"
              : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
          }`}
        >
          💬 Santai
        </button>
        <button
          type="button"
          onClick={() => setTab("ausbildung")}
          className={`flex-1 py-sm font-label text-label-md transition-colors ${
            tab === "ausbildung"
              ? "border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary"
              : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
          }`}
        >
          🏢 Ausbildung
        </button>
      </div>

      {/* CV Input (Ausbildung only) */}
      {isAusbildung && !cvSubmitted && (
        <div className="px-lg py-md border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
          <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-xs">
            Tempel CV kamu (opsional) — interviewer akan menyesuaikan pertanyaan:
          </p>
          <textarea
            value={cvText}
            onChange={(e) => setCvText(e.target.value)}
            rows={4}
            placeholder={`Nama: ...\nPendidikan: ...\nPengalaman: ...\nAusbildung yang dilamar: ...`}
            className="w-full px-md py-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface font-body text-body-sm resize-none"
          />
          <button
            type="button"
            onClick={() => {
              setCvSubmitted(true);
              setAusMessages([]);
              sendAusbildung("Hallo, ich möchte das Ausbildungsinterview beginnen.");
            }}
            className="mt-sm w-full py-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
          >
            Mulai Simulasi Interview
          </button>
        </div>
      )}

      {/* Chat area — bubble selalu terlihat */}
      <div className="flex-1 overflow-y-auto px-lg py-md flex flex-col gap-md">
        {messages.length === 0 && !(isAusbildung && !cvSubmitted) && (
          <div className="flex flex-col items-center justify-center h-full gap-md text-center">
            <span className="material-symbols-outlined text-[48px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isAusbildung ? "work" : "mic"}
            </span>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isAusbildung
                ? "Tekan mic dan mulai berbicara Bahasa Jerman."
                : "Tekan mic dan mulai berbicara Bahasa Jerman."}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-70">
              {isAusbildung
                ? "Interviewer berbahasa Jerman. Jawab sebaik mungkin!"
                : "Bicara santai dalam Bahasa Jerman. AI akan balas Jerman + artinya."}
            </p>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-md py-sm font-body text-body-md ${
                m.role === "user"
                  ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary rounded-tr-sm"
                  : "bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-tl-sm border border-light-outline-variant dark:border-dark-outline-variant"
              }`}
            >
              {m.text}
            </div>

            {/* Tombol ulangi suara — hanya untuk pesan AI */}
            {m.role === "ai" && (
              <button
                type="button"
                onClick={() => speakDe(m.text)}
                aria-label="Ulangi suara"
                className="mt-xs flex items-center gap-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">volume_up</span>
                <span className="font-body text-body-sm">Ulangi</span>
              </button>
            )}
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

      {/* Footer */}
      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant px-lg py-md flex flex-col gap-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
        {/* Text input */}
        <div className="flex items-center gap-sm">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                sendMessage(inputText);
                setInputText("");
              }
            }}
            placeholder={
              isAusbildung
                ? "Ketik jawaban dalam Bahasa Jerman..."
                : "Ketik dalam Bahasa Jerman..."
            }
            className="flex-1 px-md py-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-[16px]"
          />
          <button
            type="button"
            disabled={!inputText.trim() || loading}
            onClick={() => {
              sendMessage(inputText);
              setInputText("");
            }}
            className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]">send</span>
          </button>
        </div>

        {/* PTT mic button */}
        <button
          type="button"
          onClick={handlePtt}
          disabled={loading}
          className={`w-full py-md rounded-md font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors disabled:opacity-40 ${
            pttState === "recording"
              ? "bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error animate-pulse"
              : pendingText
              ? "bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary"
              : "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          }`}
        >
          <span className="material-symbols-outlined text-[22px]">
            {pttState === "recording" ? "stop_circle" : "mic"}
          </span>
          {pttState === "recording"
            ? "Mendengarkan… ketuk lagi untuk kirim"
            : pendingText
            ? `Ketuk kirim: "${pendingText.slice(0, 28)}${pendingText.length > 28 ? "…" : ""}"`
            : "Ketuk mic → bicara → ketuk lagi untuk kirim"}
        </button>

        {speech.error && (
          <p className="font-body text-body-sm text-light-error dark:text-dark-error text-center">
            {speech.error}
          </p>
        )}

        {isAusbildung && cvSubmitted && (
          <button
            type="button"
            onClick={() => {
              setCvSubmitted(false);
              setAusMessages([]);
              setCvText("");
            }}
            className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant underline"
          >
            Mulai ulang dengan CV baru
          </button>
        )}
      </footer>
    </div>
  );
}
