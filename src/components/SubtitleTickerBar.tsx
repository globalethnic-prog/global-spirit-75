import React from "react";
import { Captions, CaptionsOff, Globe2, Loader2, Music2 } from "lucide-react";
import {
  SUBTITLE_LANGUAGES,
  buildLyricsSearchUrl,
  getSubtitleLanguage,
} from "../lib/subtitleLanguages";
import type { AppLang } from "../lib/i18n";

interface SubtitleTickerBarProps {
  text: string;
  isWelcome: boolean;
  isLiveSpeech: boolean;
  isTranslating: boolean;
  liveSubtitlesEnabled: boolean;
  isListeningSpeech: boolean;
  canCaptureSpeech: boolean;
  isPlaying: boolean;
  targetLang: string;
  rawTrackTitle?: string | null;
  onChangeTargetLang: (code: string) => void;
  onToggleLiveSubtitles: () => void;
  lang?: AppLang;
}

export const SubtitleTickerBar: React.FC<SubtitleTickerBarProps> = ({
  text,
  isWelcome,
  isLiveSpeech,
  isTranslating,
  liveSubtitlesEnabled,
  isListeningSpeech,
  canCaptureSpeech,
  isPlaying,
  targetLang,
  rawTrackTitle,
  onChangeTargetLang,
  onToggleLiveSubtitles,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const currentLang = getSubtitleLanguage(targetLang);
  const lyricsUrl = buildLyricsSearchUrl(rawTrackTitle);
  const durationSec = Math.max(18, Math.min(50, Math.round(text.length * 0.28)));

  const badgeLabel = isLiveSpeech
    ? isEn
      ? "LIVE"
      : "LIVE"
    : liveSubtitlesEnabled && isPlaying
      ? isListeningSpeech
        ? isEn
          ? "LISTEN"
          : "ΑΚΟΥΕΙ"
        : "AI CC"
      : isWelcome
        ? "RDS"
        : "AI RDS";

  return (
    <section
      aria-label={isEn ? "Retro AI Subtitle Display" : "Ρετρό Μπάρα Υποτίτλων AI"}
      className="relative brushed-metal rounded-xl bg-[var(--faceplate)] border border-[var(--border-strong)] shadow-[var(--shadow-chassis)] p-1.5 sm:p-2"
    >
      {/* Subtle 1975 hardware mounting screws in bezel corners */}
      <span
        aria-hidden="true"
        className="retro-screw hidden sm:block absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="retro-screw hidden sm:block absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="retro-screw hidden sm:block absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rounded-full pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="retro-screw hidden sm:block absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full pointer-events-none"
      />

      {/* Inner Recessed Controls + Phosphor Glass VFD Strip */}
      <div className="flex items-center gap-2 sm:gap-2.5 sm:px-2">
        {/* Left Illuminated Hardware Indicator */}
        <div
          className={`flex items-center gap-1.5 h-9 px-2.5 rounded-lg border text-[10px] font-mono font-semibold tracking-widest shrink-0 shadow-inner ${
            isLiveSpeech
              ? "bg-[var(--surface-sunk)] border-[var(--stereo)]/60 text-[var(--stereo)] retro-vfd-live"
              : liveSubtitlesEnabled && isPlaying
                ? "bg-[var(--surface-sunk)] border-[var(--accent)]/60 text-[var(--accent-strong)] retro-vfd-amber"
                : "bg-[var(--surface-sunk)] border-[var(--border-strong)] text-[var(--accent)] retro-vfd-amber"
          }`}
        >
          {isTranslating ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isLiveSpeech
                  ? "bg-[var(--stereo)] shadow-[0_0_8px_var(--stereo)] animate-pulse"
                  : liveSubtitlesEnabled && isPlaying
                    ? "bg-[var(--accent)] shadow-[0_0_8px_var(--accent)] animate-pulse"
                    : isPlaying
                      ? "bg-[var(--accent)] shadow-[0_0_6px_var(--accent)]"
                      : "bg-[var(--ink-subtle)]"
              }`}
              aria-hidden="true"
            />
          )}
          <span className="hidden xs:inline sm:inline">{badgeLabel}</span>
        </div>

        {/* Center Recessed Retro VFD Glass Scrolling Ticker */}
        <div
          className="retro-vfd-glass relative flex-1 min-w-0 h-10 rounded-lg bg-[var(--dial-bg)] border border-[var(--border-strong)] overflow-hidden flex items-center subtitle-marquee-mask"
          dir={currentLang.rtl ? "rtl" : "ltr"}
          title={text}
        >
          <div
            key={`${currentLang.code}-${text.slice(0, 48)}`}
            className="subtitle-marquee-track flex items-center whitespace-nowrap will-change-transform"
            style={{ animationDuration: `${durationSec}s` }}
          >
            <span
              className={`text-xs sm:text-[13px] font-mono tracking-[0.06em] px-6 ${
                isLiveSpeech
                  ? "text-[var(--stereo)] font-semibold retro-vfd-live"
                  : isWelcome
                    ? "text-[var(--accent)] retro-vfd-amber"
                    : "text-[var(--accent-strong)] font-semibold retro-vfd-amber"
              }`}
            >
              {text}
            </span>
            <span
              aria-hidden="true"
              className="text-[var(--accent)]/45 text-xs select-none"
            >
              ◆
            </span>
            <span
              aria-hidden="true"
              className={`text-xs sm:text-[13px] font-mono tracking-[0.06em] px-6 ${
                isLiveSpeech
                  ? "text-[var(--stereo)] font-semibold retro-vfd-live"
                  : isWelcome
                    ? "text-[var(--accent)] retro-vfd-amber"
                    : "text-[var(--accent-strong)] font-semibold retro-vfd-amber"
              }`}
            >
              {text}
            </span>
          </div>
        </div>

        {/* Right Tactile Hardware Controls: Language Dial + Live AI Subtitles Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative flex items-center">
            <Globe2 className="w-3.5 h-3.5 text-[var(--accent)]/80 absolute left-2 pointer-events-none hidden sm:block" />
            <select
              value={currentLang.code}
              onChange={(e) => onChangeTargetLang(e.target.value)}
              aria-label={isEn ? "Subtitle language" : "Γλώσσα υποτίτλων"}
              title={
                isEn
                  ? "Auto-translate subtitles into..."
                  : "Αυτόματη μετάφραση υποτίτλων σε..."
              }
              className="h-9 pl-2 sm:pl-7 pr-2 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-[11px] sm:text-xs font-medium text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] cursor-pointer max-w-[92px] sm:max-w-[132px] shadow-inner"
            >
              {SUBTITLE_LANGUAGES.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.flag} {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleLiveSubtitles}
            aria-pressed={liveSubtitlesEnabled}
            aria-label={
              liveSubtitlesEnabled
                ? isEn
                  ? "Disable live speech subtitles"
                  : "Απενεργοποίηση ζωντανών υποτίτλων ομιλίας"
                : isEn
                  ? "Enable live speech subtitles"
                  : "Ενεργοποίηση ζωντανών υποτίτλων ομιλίας"
            }
            title={
              !canCaptureSpeech && isPlaying
                ? isEn
                  ? "Live audio capture unavailable on this direct stream (track titles still auto-translate)"
                  : "Αυτός ο απευθείας σταθμός δεν επιτρέπει λήψη ήχου (οι τίτλοι μεταφράζονται αυτόματα)"
                : liveSubtitlesEnabled
                  ? isEn
                    ? "Live AI speech subtitles ON (click to stop)"
                    : "Ζωντανοί υπότιτλοι ομιλίας ΕΝΕΡΓΟΙ (πάτα για διακοπή)"
                  : isEn
                    ? "Enable live AI speech-to-subtitle translation"
                    : "Ενεργοποίηση ζωντανής μεταγραφής & μετάφρασης ομιλίας"
            }
            className={`h-9 px-2.5 rounded-lg border flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors shadow-inner ${
              liveSubtitlesEnabled
                ? "bg-[var(--stereo)]/20 border-[var(--stereo)]/70 text-[var(--stereo)]"
                : "bg-[var(--surface-sunk)] border-[var(--border-strong)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
            }`}
          >
            {liveSubtitlesEnabled ? (
              <Captions className="w-3.5 h-3.5" />
            ) : (
              <CaptionsOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {liveSubtitlesEnabled
                ? isEn
                  ? "Live AI"
                  : "Live AI"
                : isEn
                  ? "Subtitles"
                  : "Υπότιτλοι"}
            </span>
          </button>

          {lyricsUrl && (
            <a
              href={lyricsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={isEn ? "Find song lyrics" : "Βρες τους στίχους"}
              title={isEn ? "Open full song lyrics search" : "Αναζήτηση στίχων τραγουδιού"}
              className="h-9 px-2.5 rounded-lg border bg-[var(--surface-sunk)] border-[var(--border-strong)] text-[var(--accent)] hover:text-[var(--accent-strong)] hover:border-[var(--accent)] flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors shadow-inner"
            >
              <Music2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">
                {isEn ? "Lyrics" : "Στίχοι"}
              </span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
