"use client";

import { useCallback, useEffect, useRef, useState } from "react";

let currentAudio: HTMLAudioElement | null = null;

export function stopGermanAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakGerman(
  text: string,
  rate = 1.0,
  onEnd?: () => void
): Promise<void> {
  if (typeof window === "undefined") return;
  stopGermanAudio();

  const cleanText = text.replace(/[„“"]/g, "").trim();
  if (!cleanText) {
    onEnd?.();
    return;
  }

  // Try /api/tts first for consistent natural German voice
  try {
    const url = `/api/tts?text=${encodeURIComponent(cleanText)}&lang=de`;
    const res = await fetch(url);
    if (res.ok && res.headers.get("content-type")?.includes("audio")) {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const audio = new Audio(blobUrl);
      audio.playbackRate = rate;
      currentAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(blobUrl);
        onEnd?.();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        fallbackWebSpeech(cleanText, rate, onEnd);
      };
      await audio.play();
      return;
    }
  } catch {
    // Fall back to browser SpeechSynthesis below
  }

  fallbackWebSpeech(cleanText, rate, onEnd);
}

function fallbackWebSpeech(text: string, rate: number, onEnd?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "de-DE";
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const deVoice = voices.find((v) => v.lang.toLowerCase().startsWith("de"));
  if (deVoice) utter.voice = deVoice;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [idx: number]: {
      isFinal: boolean;
      [altIdx: number]: { transcript: string };
    };
  };
}

export function useGermanSpeechRecognition() {
  const [supported, setSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSupported(Boolean(ctor));
  }, []);

  const start = useCallback(
    (onFinal?: (finalText: string, elapsedMs: number) => void) => {
      if (typeof window === "undefined") return;
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!ctor) {
        setError("Browser ini belum mendukung Speech Recognition. Pakai input teks.");
        return;
      }

      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }

      const rec = new ctor();
      rec.lang = "de-DE";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      setError(null);
      setTranscript("");
      startTimeRef.current = Date.now();
      let latestText = "";

      rec.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript + " ";
        }
        latestText = combined.trim();
        setTranscript(latestText);
      };

      rec.onerror = (ev) => {
        setError(
          ev.error === "not-allowed"
            ? "Izin mikrofon ditolak. Aktifkan izin mic atau pakai mode ketik."
            : `Mikrofon error: ${ev.error}`
        );
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        const elapsed = startTimeRef.current ? Date.now() - startTimeRef.current : 0;
        if (latestText && onFinal) {
          onFinal(latestText, elapsed);
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    },
    []
  );

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const reset = useCallback(() => {
    setTranscript("");
    setError(null);
  }, []);

  return { supported, isListening, transcript, error, start, stop, reset };
}
