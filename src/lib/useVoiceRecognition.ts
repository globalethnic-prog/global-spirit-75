import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceLang } from "./voiceCommands";
import { pickSupportedAudioMimeType } from "./audioEngine";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(blob);
  });
}

export type VoiceMode = "native" | "audio-upload" | "unsupported";

export interface UseVoiceRecognitionOptions {
  lang: VoiceLang;
  onFinalTranscript: (transcript: string) => void;
  onStartListening?: () => void;
  onEndListening?: () => void;
}

export function useVoiceRecognition({
  lang,
  onFinalTranscript,
  onStartListening,
  onEndListening,
}: UseVoiceRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<VoiceMode>("native");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const maxRecordTimerRef = useRef<number | null>(null);
  const finalDeliveredRef = useRef(false);
  const cancelledRef = useRef(false);
  const lastTranscriptRef = useRef("");
  const sessionIdRef = useRef(0);

  const onFinalRef = useRef(onFinalTranscript);
  const onStartRef = useRef(onStartListening);
  const onEndRef = useRef(onEndListening);
  onFinalRef.current = onFinalTranscript;
  onStartRef.current = onStartListening;
  onEndRef.current = onEndListening;

  useEffect(() => {
    const hasNative = Boolean(getSpeechRecognitionCtor());
    const hasMedia =
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof MediaRecorder !== "undefined";
    setMode(hasNative ? "native" : hasMedia ? "audio-upload" : "unsupported");
  }, []);

  const cleanupMedia = useCallback(() => {
    if (maxRecordTimerRef.current) {
      window.clearTimeout(maxRecordTimerRef.current);
      maxRecordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const stop = useCallback(
    (cancel = false) => {
      cancelledRef.current = cancel;
      if (cancel) {
        sessionIdRef.current += 1;
      }
      if (recognitionRef.current) {
        const activeRec = recognitionRef.current;
        recognitionRef.current = null;
        try {
          if (cancel) activeRec.abort();
          else activeRec.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          cleanupMedia();
        }
      } else {
        cleanupMedia();
      }
      if (cancel) {
        setIsListening(false);
        setIsTranscribing(false);
        setInterimTranscript("");
        onEndRef.current?.();
      }
    },
    [cleanupMedia]
  );

  const startAudioUploadFallback = useCallback(async () => {
    const isEn = lang === "en-US";
    if (typeof navigator === "undefined" || typeof navigator.mediaDevices?.getUserMedia !== "function" || typeof MediaRecorder === "undefined") {
      setError(
        isEn
          ? "Voice recognition is not supported in this browser. Type your command below."
          : "Ο περιηγητής δεν υποστηρίζει μικρόφωνο. Γράψε την εντολή σου παρακάτω."
      );
      setIsListening(false);
      onEndRef.current?.();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const resolvedMime = (mimeType || recorder.mimeType || "audio/webm").split(";")[0];
        const blob = new Blob(audioChunksRef.current, { type: resolvedMime });
        cleanupMedia();
        setIsListening(false);

        if (wasCancelled) {
          onEndRef.current?.();
          return;
        }

        if (blob.size < 800) {
          setError(
            isEn
              ? "No speech detected. Hold still and speak a bit louder."
              : "Δεν ακούστηκε φωνή. Μίλησε λίγο πιο δυνατά."
          );
          onEndRef.current?.();
          return;
        }

        setIsTranscribing(true);
        setError(null);
        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch("/api/voice-transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64, mimeType: resolvedMime, lang }),
          });
          const data = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok) {
            setError(
              data.error ||
                (isEn ? "Could not recognize your voice." : "Αδυναμία αναγνώρισης φωνής.")
            );
            onEndRef.current?.();
            return;
          }
          const transcript = (data.transcript || "").trim();
          if (!transcript) {
            setError(
              isEn
                ? "I didn't catch that. Try saying e.g. 'Jazz from Tokyo'."
                : "Δεν κατάλαβα καθαρά. Δοκίμασε π.χ. «Βάλε jazz από Τόκιο»."
            );
            onEndRef.current?.();
            return;
          }
          setInterimTranscript(transcript);
          onEndRef.current?.();
          onFinalRef.current(transcript);
        } catch {
          setError(
            isEn ? "Connection error while recognizing speech." : "Σφάλμα σύνδεσης στη φωνητική αναγνώριση."
          );
          onEndRef.current?.();
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      setMode("audio-upload");
      setError(null);
      setInterimTranscript("");
      setIsListening(true);
      onStartRef.current?.();
      recorder.start();

      // Auto-stop after 7 seconds for snappy mobile UX
      maxRecordTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      }, 7000);
    } catch (err: unknown) {
      cleanupMedia();
      setIsListening(false);
      onEndRef.current?.();
      const errName = (err as { name?: string })?.name || "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setError(
          isEn
            ? "Microphone access denied. Allow mic permission in browser settings or type below."
            : "Δεν δόθηκε άδεια μικροφώνου. Επίτρεψε το μικρόφωνο στις ρυθμίσεις ή γράψε παρακάτω."
        );
      } else {
        setError(
          isEn
            ? "Could not access microphone. Type your command below."
            : "Δεν είναι δυνατή η πρόσβαση στο μικρόφωνο. Γράψε την εντολή παρακάτω."
        );
      }
    }
  }, [lang, cleanupMedia]);

  const start = useCallback(
    (overrideLang?: VoiceLang) => {
      const targetLang = overrideLang || lang;
      const isEn = targetLang === "en-US";
      stop(true);
      setError(null);
      setInterimTranscript("");
      finalDeliveredRef.current = false;
      cancelledRef.current = false;
      lastTranscriptRef.current = "";

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        void startAudioUploadFallback();
        return;
      }

      const mySessionId = ++sessionIdRef.current;

      try {
        const rec = new Ctor();
        rec.lang = targetLang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          if (sessionIdRef.current !== mySessionId) return;
          setMode("native");
          setIsListening(true);
          onStartRef.current?.();
        };

        rec.onresult = (ev) => {
          if (sessionIdRef.current !== mySessionId) return;
          let interim = "";
          let finalText = "";
          for (let i = 0; i < ev.results.length; i++) {
            const res = ev.results[i];
            const text = res[0]?.transcript || "";
            if (res.isFinal) {
              finalText += text;
            } else {
              interim += text;
            }
          }
          const combined = (finalText || interim).trim();
          lastTranscriptRef.current = combined;
          setInterimTranscript(combined);

          if (finalText.trim() && !finalDeliveredRef.current) {
            finalDeliveredRef.current = true;
            setIsListening(false);
            recognitionRef.current = null;
            onEndRef.current?.();
            onFinalRef.current(finalText.trim());
          }
        };

        rec.onerror = (ev) => {
          if (sessionIdRef.current !== mySessionId || cancelledRef.current) return;
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            setError(
              isEn
                ? "Microphone permission was blocked. Allow it in your browser settings or type below."
                : "Η άδεια μικροφώνου αποκλείστηκε. Ενεργοποίησέ τη στις ρυθμίσεις ή γράψε παρακάτω."
            );
            setIsListening(false);
            recognitionRef.current = null;
            onEndRef.current?.();
            return;
          }
          if (ev.error === "no-speech") {
            setError(
              isEn
                ? "No speech heard. Tap the mic and try again."
                : "Δεν ακούστηκε φωνή. Πάτα το μικρόφωνο και δοκίμασε ξανά."
            );
            setIsListening(false);
            recognitionRef.current = null;
            onEndRef.current?.();
            return;
          }
          if (ev.error === "aborted") {
            setIsListening(false);
            onEndRef.current?.();
            return;
          }
          // For network / audio-capture / language-not-supported errors on mobile, try audio upload fallback
          recognitionRef.current = null;
          setIsListening(false);
          if (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function" && typeof MediaRecorder !== "undefined") {
            void startAudioUploadFallback();
          } else {
            setError(
              isEn
                ? "Voice recognition error. Please try again or type below."
                : "Πρόβλημα στην αναγνώριση φωνής. Δοκίμασε ξανά ή γράψε παρακάτω."
            );
            onEndRef.current?.();
          }
        };

        rec.onend = () => {
          if (sessionIdRef.current !== mySessionId) return;
          recognitionRef.current = null;
          setIsListening(false);
          // Deliver best transcript if browser ended without marking isFinal
          if (
            !cancelledRef.current &&
            !finalDeliveredRef.current &&
            lastTranscriptRef.current.trim()
          ) {
            finalDeliveredRef.current = true;
            onEndRef.current?.();
            onFinalRef.current(lastTranscriptRef.current.trim());
            return;
          }
          onEndRef.current?.();
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        void startAudioUploadFallback();
      }
    },
    [lang, stop, startAudioUploadFallback]
  );

  useEffect(() => {
    return () => {
      stop(true);
    };
  }, [stop]);

  return {
    isListening,
    isTranscribing,
    interimTranscript,
    error,
    mode,
    setError,
    setInterimTranscript,
    start,
    stop,
  };
}
