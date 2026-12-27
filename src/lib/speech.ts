"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const AUTO_VOICE_KEY = "lernraum-auto-voice";

let currentAudio: HTMLAudioElement | null = null;

export function isAutoVoiceEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(AUTO_VOICE_KEY) !== "false";
}

export function setAutoVoiceEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTO_VOICE_KEY, enabled ? "true" : "false");
}

export function stopGermanAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = "";
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Mobile/iOS-Safari-safe German sentence TTS:
 * Creates `new Audio(url)` and calls `.play()` synchronously inside the user gesture
 * (no `await fetch()` before `.play()`), falling back to browser SpeechSynthesis `de-DE`.
 */
export function speakGerman(
  text: string,
  rate = 1.0,
  onEnd?: () => void
): void {
  if (typeof window === "undefined") return;
  stopGermanAudio();

  const cleanText = text.replace(/[„“"]/g, "").trim();
  if (!cleanText) {
    onEnd?.();
    return;
  }

  const url = `/api/tts?text=${encodeURIComponent(cleanText)}&lang=de`;
  const audio = new Audio(url);
  audio.playbackRate = rate;
  currentAudio = audio;

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    onEnd?.();
  };

  const triggerFallback = () => {
    if (settled) return;
    settled = true;
    if (currentAudio === audio) currentAudio = null;
    fallbackWebSpeech(cleanText, rate, onEnd);
  };

  audio.onended = finish;
  audio.onerror = triggerFallback;

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => {
      triggerFallback();
    });
  }
}

/**
 * Low-latency German word/chunk pronunciation for Duolingo-style word tile taps.
 * Uses native `de-DE` SpeechSynthesis immediately if available (0ms network delay),
 * or falls back to direct `/api/tts` Audio stream.
 */
export function speakGermanWord(word: string): void {
  if (typeof window === "undefined") return;
  if (!isAutoVoiceEnabled()) return;

  const clean = word.replace(/[„“"?.!,;:()]/g, "").trim();
  if (!clean) return;

  if ("speechSynthesis" in window) {
    const voices = window.speechSynthesis.getVoices();
    const deVoice = voices.find((v) => v.lang.toLowerCase().startsWith("de"));
    if (deVoice) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "de-DE";
      utter.voice = deVoice;
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
      return;
    }
  }

  speakGerman(clean, 1.0);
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

export function useGermanSpeechRecognition(defaultLang = "de-DE") {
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
    (onFinal?: (finalText: string, elapsedMs: number) => void, langOverride?: string) => {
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
      rec.lang = langOverride ?? defaultLang;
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
