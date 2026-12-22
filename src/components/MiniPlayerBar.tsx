import React, { useEffect, useState } from "react";
import {
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  SkipBack,
  SkipForward,
  Square,
  X,
} from "lucide-react";
import type { Station } from "../types/radio";
import { VINYL_COVER_IMAGE } from "../data/presets";
import type { AppLang } from "../lib/i18n";

interface MiniPlayerBarProps {
  station: Station;
  nowPlayingTitle: string | null;
  isPlaying: boolean;
  isBuffering: boolean;
  isRecording: boolean;
  canUsePip: boolean;
  isPipOpen: boolean;
  onPlayPause: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExpand: () => void;
  onTogglePip?: () => void;
  onClose: () => void;
  lang?: AppLang;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({
  station,
  nowPlayingTitle,
  isPlaying,
  isBuffering,
  isRecording,
  canUsePip,
  isPipOpen,
  onPlayPause,
  onStop,
  onPrev,
  onNext,
  onExpand,
  onTogglePip,
  onClose,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const [artError, setArtError] = useState(false);

  useEffect(() => {
    setArtError(false);
  }, [station.id]);

  const displayArt =
    station.favicon && !artError ? station.favicon : VINYL_COVER_IMAGE;

  const statusText = isBuffering
    ? isEn
      ? "Connecting..."
      : "Σύνδεση..."
    : nowPlayingTitle
      ? nowPlayingTitle
      : isPlaying
        ? isEn
          ? "Live broadcast"
          : "Ζωντανή μετάδοση"
        : isEn
          ? "Stopped"
          : "Σταματημένο";

  return (
    <aside
      aria-label={isEn ? "Mini radio player" : "Μικρό player ραδιοφώνου"}
      className="fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)] bg-[var(--canvas-elevated)]/96 backdrop-blur-md border-t border-[var(--border-strong)] shadow-[0_-8px_28px_rgba(0,0,0,0.45)]"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-[68px] flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: Artwork + Station / Track info (tap to expand full receiver) */}
        <button
          type="button"
          onClick={onExpand}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
          title={isEn ? "Expand full receiver" : "Άνοιγμα πλήρους δέκτη"}
        >
          <div className="relative w-11 h-11 rounded-full shrink-0 border border-[var(--border-strong)] bg-[var(--surface-sunk)] overflow-hidden">
            <img
              src={displayArt}
              alt={station.name}
              referrerPolicy="no-referrer"
              onError={() => setArtError(true)}
              className={`w-full h-full object-cover ${
                isPlaying && !isBuffering ? "vinyl-spin" : ""
              }`}
            />
            <span
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              aria-hidden="true"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--canvas-elevated)] border border-[var(--border-strong)]" />
            </span>
            {isRecording && (
              <span
                className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[var(--record)] border border-[var(--canvas-elevated)] animate-pulse"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-display text-sm sm:text-base font-semibold text-[var(--ink)] group-hover:text-[var(--accent-strong)] truncate leading-tight">
              {station.name}
            </div>
            <div
              className={`text-xs truncate mt-0.5 ${
                nowPlayingTitle && isPlaying
                  ? "text-[var(--accent-strong)]"
                  : isBuffering
                    ? "text-[var(--accent)]"
                    : "text-[var(--ink-muted)]"
              }`}
            >
              {statusText}
            </div>
          </div>
        </button>

        {/* Right: Compact Transport Controls (Prev / Play-Pause / Next / Stop / PiP / Expand / Close) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label={isEn ? "Previous station" : "Προηγούμενος σταθμός"}
            title={isEn ? "Previous station" : "Προηγούμενος σταθμός"}
            className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onPlayPause}
            aria-label={
              isPlaying ? (isEn ? "Pause" : "Παύση") : isEn ? "Play" : "Αναπαραγωγή"
            }
            title={
              isPlaying ? (isEn ? "Pause" : "Παύση") : isEn ? "Play" : "Αναπαραγωγή"
            }
            className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-strong)] shadow-md cursor-pointer transition-transform active:scale-95"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label={isEn ? "Next station" : "Επόμενος σταθμός"}
            title={isEn ? "Next station" : "Επόμενος σταθμός"}
            className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onStop}
            aria-label={isEn ? "Stop playback" : "Διακοπή (Stop)"}
            title={isEn ? "Stop playback" : "Διακοπή (Stop)"}
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--record)] hover:text-[var(--record)] cursor-pointer transition-colors"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>

          {canUsePip && onTogglePip && (
            <button
              type="button"
              onClick={onTogglePip}
              aria-label={
                isPipOpen
                  ? isEn
                    ? "Close floating mini-window"
                    : "Κλείσιμο μικρού παραθύρου"
                  : isEn
                    ? "Pop out floating mini-window"
                    : "Μικρό παράθυρο στην οθόνη"
              }
              title={
                isPipOpen
                  ? isEn
                    ? "Close floating mini-window"
                    : "Κλείσιμο μικρού παραθύρου"
                  : isEn
                    ? "Pop out floating mini-window"
                    : "Μικρό παράθυρο στην οθόνη"
              }
              className={`hidden md:flex w-9 h-9 rounded-lg items-center justify-center border cursor-pointer transition-colors ${
                isPipOpen
                  ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent-strong)]"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
              }`}
            >
              <PictureInPicture2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onExpand}
            aria-label={isEn ? "Expand receiver" : "Μεγέθυνση δέκτη"}
            title={isEn ? "Expand receiver" : "Μεγέθυνση δέκτη"}
            className="hidden sm:flex w-9 h-9 rounded-lg items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close mini-player and stop" : "Κλείσιμο και διακοπή"}
            title={isEn ? "Close mini-player and stop" : "Κλείσιμο και διακοπή"}
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-subtle)] hover:text-[var(--record)] hover:border-[var(--record)]/60 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
