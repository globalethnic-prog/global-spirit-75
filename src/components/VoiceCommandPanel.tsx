import React, { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Send, Square, Volume2, X } from "lucide-react";
import {
  VOICE_EXAMPLE_PHRASES,
  type VoiceLang,
} from "../lib/voiceCommands";
import type { VoiceMode } from "../lib/useVoiceRecognition";

interface VoiceCommandPanelProps {
  isOpen: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  lang: VoiceLang;
  mode: VoiceMode;
  interimTranscript: string;
  error: string | null;
  lastFeedback: string | null;
  onClose: () => void;
  onChangeLang: (lang: VoiceLang) => void;
  onToggleListening: () => void;
  onSubmitCommand: (text: string) => void;
}

export const VoiceCommandPanel: React.FC<VoiceCommandPanelProps> = ({
  isOpen,
  isListening,
  isTranscribing,
  lang,
  mode,
  interimTranscript,
  error,
  lastFeedback,
  onClose,
  onChangeLang,
  onToggleListening,
  onSubmitCommand,
}) => {
  const [manualText, setManualText] = useState("");
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const isEn = lang === "en-US";

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const visibleExamples = VOICE_EXAMPLE_PHRASES.filter((p) =>
    isEn ? p.lang === "en" : p.lang === "el"
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualText.trim();
    if (!cleaned) return;
    setManualText("");
    onSubmitCommand(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? "Voice Command Console" : "Φωνητικές Εντολές"}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--canvas-elevated)] border-t sm:border border-[var(--border-strong)] shadow-2xl p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto retro-scroll pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        {/* Header: Title, EL/EN toggle, Close */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-[var(--ink)] tracking-wide">
              {isEn ? "Voice Control" : "Φωνητική Εντολή"}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {isEn
                ? "Speak in English or Greek to tune stations"
                : "Μίλησε στα Ελληνικά ή Αγγλικά για σταθμό, είδος ή χώρα"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* EL / EN Switch */}
            <div
              className="flex items-center p-0.5 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)]"
              role="group"
              aria-label={isEn ? "Voice recognition language" : "Γλώσσα φωνητικής αναγνώρισης"}
            >
              <button
                type="button"
                onClick={() => onChangeLang("el-GR")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  lang === "el-GR"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
                aria-pressed={lang === "el-GR"}
              >
                EL
              </button>
              <button
                type="button"
                onClick={() => onChangeLang("en-US")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  lang === "en-US"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
                aria-pressed={lang === "en-US"}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              aria-label={isEn ? "Close voice control" : "Κλείσιμο φωνητικού ελέγχου"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Tactile Mic Button & Status */}
        <div className="flex flex-col items-center text-center py-3">
          <div className="relative flex items-center justify-center">
            {isListening && (
              <>
                <span
                  className="voice-pulse-ring absolute w-24 h-24 rounded-full border-2 border-[var(--accent)]/60 pointer-events-none"
                  aria-hidden="true"
                />
                <span
                  className="voice-pulse-ring voice-pulse-delay absolute w-24 h-24 rounded-full border-2 border-[var(--accent)]/40 pointer-events-none"
                  aria-hidden="true"
                />
              </>
            )}

            <button
              type="button"
              onClick={onToggleListening}
              disabled={isTranscribing}
              aria-label={
                isListening
                  ? isEn
                    ? "Stop listening"
                    : "Διακοπή ακρόασης"
                  : isEn
                  ? "Start listening"
                  : "Έναρξη ακρόασης"
              }
              className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center shadow-xl transition-transform active:scale-95 cursor-pointer disabled:opacity-60 ${
                isListening
                  ? "bg-[var(--record)] text-white"
                  : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-strong)]"
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : isListening && mode === "audio-upload" ? (
                <Square className="w-7 h-7 fill-current" />
              ) : isListening ? (
                <Mic className="w-9 h-9" />
              ) : mode === "unsupported" ? (
                <MicOff className="w-8 h-8" />
              ) : (
                <Mic className="w-9 h-9" />
              )}
            </button>
          </div>

          <div className="mt-4 text-sm font-semibold text-[var(--ink)]">
            {isTranscribing
              ? isEn
                ? "Recognizing voice..."
                : "Αναγνώριση εντολής..."
              : isListening
              ? mode === "audio-upload"
                ? isEn
                  ? "Recording... tap to send"
                  : "Καταγραφή... πάτα ξανά για αποστολή"
                : isEn
                ? "Listening..."
                : "Ακούω..."
              : isEn
              ? "Tap the mic and speak"
              : "Πάτα το μικρόφωνο και μίλησε"}
          </div>

          {/* Live transcript display */}
          <div className="mt-2 min-h-[44px] w-full rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)] px-4 py-2.5 flex items-center justify-center">
            {interimTranscript ? (
              <span className="text-sm sm:text-base font-medium text-[var(--accent-strong)]">
                «{interimTranscript}»
              </span>
            ) : lastFeedback && !isListening && !error ? (
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm text-[var(--stereo)]">
                <Volume2 className="w-4 h-4 shrink-0" />
                {lastFeedback}
              </span>
            ) : (
              <span className="text-xs text-[var(--ink-subtle)]">
                {isEn
                  ? "e.g. \"Play jazz from Tokyo\" or \"Pause\""
                  : "π.χ. «Βάλε jazz από Ιαπωνία» ή «Παύση»"}
              </span>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="mt-3 w-full rounded-lg bg-[var(--record)]/12 border border-[var(--record)]/35 px-3.5 py-2 text-xs text-[var(--ink)]"
            >
              {error}
            </p>
          )}
        </div>

        {/* Manual / fallback input inside the voice panel */}
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={
              isEn
                ? "Or type a voice command..."
                : "Ή γράψε την εντολή εδώ..."
            }
            aria-label={isEn ? "Type a voice command" : "Πληκτρολόγησε εντολή"}
            className="flex-1 min-w-0 h-10 px-3.5 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={!manualText.trim()}
            className="h-10 px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] disabled:opacity-40 cursor-pointer flex items-center justify-center shrink-0"
            aria-label={isEn ? "Run command" : "Εκτέλεση εντολής"}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* Quick Tap Example Commands */}
        <div>
          <div className="text-xs text-[var(--ink-subtle)] mb-2">
            {isEn ? "Try saying (or tap):" : "Δοκίμασε να πεις (ή πάτα):"}
          </div>
          <div className="flex flex-wrap gap-2">
            {visibleExamples.map((ex) => (
              <button
                key={ex.text}
                type="button"
                onClick={() => onSubmitCommand(ex.text)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                {ex.text}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
