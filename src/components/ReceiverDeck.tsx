import React, { useState, useEffect } from "react";
import {
  Disc3,
  Heart,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Volume2,
  VolumeX,
  Clock,
  Circle,
  AlertCircle,
  Minimize2,
  PictureInPicture2,
  Download,
  FolderOpen,
  X,
  Repeat1,
} from "lucide-react";
import type { FavoriteCategory, RadioBand, RecordingEntry, SkinId, Station } from "../types/radio";
import {
  SKIN_OPTIONS,
  VINYL_COVER_IMAGE,
  WALNUT_TEXTURE_IMAGE,
  formatBytes,
  formatDuration,
  getCountryFlag,
  getStationBandPosition,
} from "../data/presets";
import {
  SKIN_EN,
  getLocalizedCategoryName,
  getLocalizedCountryName,
  type AppLang,
} from "../lib/i18n";
import { AnalogVuMeter } from "./AnalogVuMeter";
import { TuningDial } from "./TuningDial";
import { EqualizerPanel } from "./EqualizerPanel";

interface ReceiverDeckProps {
  station: Station | null;
  nowPlayingTitle: string | null;
  isPlaying: boolean;
  isBuffering: boolean;
  streamError: string | null;
  isDirectFallback: boolean;
  volume: number;
  muted: boolean;
  levels: { left: number; right: number; bars: number[] };
  isRecording: boolean;
  recordingSeconds: number;
  isFavorite: boolean;
  favoriteCategoryId?: string;
  categories: FavoriteCategory[];
  skin: SkinId;
  eqGains: [number, number, number, number, number];
  activeEqPresetId: string;
  sleepSecondsLeft: number | null;
  band: RadioBand;
  queueStations: Station[];
  programBanner: string | null;
  onChangeBand: (band: RadioBand) => void;
  onTuneStation: (station: Station) => void;
  onChangeSkin: (skin: SkinId) => void;
  onPlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleRecord: () => void;
  onToggleFavorite: (station: Station, categoryId: string) => void;
  onChangeEqGain: (idx: number, val: number) => void;
  onApplyEqPreset: (presetId: string) => void;
  onSetSleepTimer: (mins: number | null) => void;
  onStop?: () => void;
  onMinimize?: () => void;
  canUsePip?: boolean;
  isPipOpen?: boolean;
  onTogglePip?: () => void;
  lastSavedRecording?: RecordingEntry | null;
  onDownloadLastRecording?: (rec: RecordingEntry) => void;
  onOpenRecordingsArchive?: () => void;
  onDismissLastRecording?: () => void;
  perSongEnabled?: boolean;
  onTogglePerSong?: () => void;
  lang?: AppLang;
}

export const ReceiverDeck: React.FC<ReceiverDeckProps> = ({
  station,
  nowPlayingTitle,
  isPlaying,
  isBuffering,
  streamError,
  isDirectFallback,
  volume,
  muted,
  levels,
  isRecording,
  recordingSeconds,
  isFavorite,
  favoriteCategoryId,
  categories,
  skin,
  eqGains,
  activeEqPresetId,
  sleepSecondsLeft,
  band,
  queueStations,
  programBanner,
  onChangeBand,
  onTuneStation,
  onChangeSkin,
  onPlayPause,
  onPrev,
  onNext,
  onVolumeChange,
  onToggleMute,
  onToggleRecord,
  onToggleFavorite,
  onChangeEqGain,
  onApplyEqPreset,
  onSetSleepTimer,
  onStop,
  onMinimize,
  canUsePip = false,
  isPipOpen = false,
  onTogglePip,
  lastSavedRecording = null,
  onDownloadLastRecording,
  onOpenRecordingsArchive,
  onDismissLastRecording,
  perSongEnabled = false,
  onTogglePerSong,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const [showEq, setShowEq] = useState(false);
  const [showCatPicker, setShowCatPicker] = useState(false);
  const [artError, setArtError] = useState(false);

  useEffect(() => {
    setArtError(false);
  }, [station?.id]);

  const frequencyNum = station ? getStationBandPosition(station.id, band) : getStationBandPosition("default", band);
  const flag = station ? getCountryFlag(station.countryCode) : "";
  const countryLabel = station
    ? station.countryCode
      ? getLocalizedCountryName(station.countryCode, lang, station.country)
      : station.country || (isEn ? "International" : "Διεθνές")
    : "";

  const displayArt =
    station?.favicon && !artError ? station.favicon : VINYL_COVER_IMAGE;

  return (
    <section
      aria-label={isEn ? "Retro radio receiver" : "Ρετρό δέκτης ραδιοφώνου"}
      className="relative rounded-xl overflow-hidden shadow-[var(--shadow-chassis)] border border-[var(--border-strong)]"
    >
      {/* Subtle walnut/mahogany wood cabinet trim on wooden skins */}
      {(skin === "walnut" || skin === "burgundy") && (
        <div
          className="pointer-events-none absolute inset-0 opacity-35 mix-blend-multiply"
          style={{
            backgroundImage: `url(${WALNUT_TEXTURE_IMAGE})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
          aria-hidden="true"
        />
      )}

      {/* Outer Cabinet Padding -> Inner Brushed Aluminum Faceplate */}
      <div className="relative p-2.5 sm:p-4">
        <div className="brushed-metal rounded-lg bg-[var(--faceplate)] border border-[var(--border)] p-4 sm:p-5">
          {/* Top Faceplate Strip: Model Mark + 7-Skin Tactile Swatch Switcher + Mini/PiP */}
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 pb-3.5 mb-4 border-b border-[var(--border)]">
            <div className="flex items-baseline gap-3 min-w-0 shrink-0">
              <span className="font-display text-sm sm:text-base font-semibold tracking-wider text-[var(--ink)] whitespace-nowrap">
                Global Spirit 75 · {isEn ? "Stereo Receiver" : "Στερεοφωνικός Δέκτης"}
              </span>
              {sleepSecondsLeft !== null && (
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[var(--accent)]">
                  <Clock className="w-3.5 h-3.5" />
                  {formatDuration(sleepSecondsLeft)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Retro Skin Selector (7 Skins) */}
              <div
                className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[var(--surface-sunk)] border border-[var(--border)]"
                role="group"
                aria-label={isEn ? "Receiver skin selector" : "Επιλογή εμφάνισης δέκτη"}
              >
                {SKIN_OPTIONS.map((opt) => {
                  const active = skin === opt.id;
                  const skinLabel = isEn ? SKIN_EN[opt.id]?.label || opt.label : opt.label;
                  const skinSub = isEn ? SKIN_EN[opt.id]?.subtitle || opt.subtitle : opt.subtitle;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeSkin(opt.id)}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      }`}
                      title={`${skinLabel} — ${skinSub}`}
                      aria-label={skinLabel}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/30 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${opt.swatches[0]} 45%, ${opt.swatches[2]} 55%)`,
                        }}
                        aria-hidden="true"
                      />
                      <span className={active ? "inline" : "hidden 2xl:inline"}>{skinLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Minimize to Mini-Player & Optional Floating Mini-Window */}
              {(onMinimize || (canUsePip && onTogglePip)) && (
                <div className="flex items-center gap-1 shrink-0">
                  {canUsePip && onTogglePip && (
                    <button
                      type="button"
                      onClick={onTogglePip}
                      title={
                        isPipOpen
                          ? isEn
                            ? "Close floating mini-window"
                            : "Κλείσιμο μικρού παραθύρου"
                          : isEn
                            ? "Pop out floating mini-window"
                            : "Μικρό παράθυρο στην οθόνη"
                      }
                      aria-label={
                        isPipOpen
                          ? isEn
                            ? "Close floating mini-window"
                            : "Κλείσιμο μικρού παραθύρου"
                          : isEn
                            ? "Pop out floating mini-window"
                            : "Μικρό παράθυρο στην οθόνη"
                      }
                      className={`w-8 h-8 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                        isPipOpen
                          ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent-strong)]"
                          : "bg-[var(--surface-sunk)] border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                      }`}
                    >
                      <PictureInPicture2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {onMinimize && (
                    <button
                      type="button"
                      onClick={onMinimize}
                      disabled={!station}
                      title={
                        isEn
                          ? "Minimize to bottom mini-player"
                          : "Ελαχιστοποίηση σε μικρό player κάτω"
                      }
                      aria-label={
                        isEn
                          ? "Minimize to bottom mini-player"
                          : "Ελαχιστοποίηση σε μικρό player κάτω"
                      }
                      className="w-8 h-8 rounded-md bg-[var(--surface-sunk)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Main Instrument Row: Analog Tuning Dial + Twin VU Meters */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch mb-5">
            <div className="lg:col-span-8 flex flex-col justify-between">
              <TuningDial
                band={band}
                onChangeBand={onChangeBand}
                frequency={frequencyNum}
                isPlaying={isPlaying}
                isBuffering={isBuffering}
                isRecording={isRecording}
                bars={levels.bars}
                stationName={station?.name}
                queueStations={queueStations}
                currentStationId={station?.id}
                onTuneStation={onTuneStation}
                programBanner={programBanner}
                lang={lang}
              />
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <AnalogVuMeter label="LEFT" level={isPlaying ? levels.left : 0} lang={lang} />
              <AnalogVuMeter label="RIGHT" level={isPlaying ? levels.right : 0} lang={lang} />
            </div>
          </div>

          {/* Now Playing & Tactile Controls Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            {/* Artwork + Current Track Info */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full shrink-0 border-2 border-[var(--border-strong)] bg-[var(--surface-sunk)] overflow-hidden shadow-lg">
                <img
                  src={displayArt}
                  alt={station?.name || "Global Spirit 75"}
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
                  <span className="w-4 h-4 rounded-full bg-[var(--faceplate)] border border-[var(--border-strong)]" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-[var(--ink-subtle)] truncate">
                  {station ? (
                    <>
                      <span>
                        {flag ? `${flag} ` : ""}
                        {countryLabel}
                      </span>
                      {station.state && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{station.state}</span>
                        </>
                      )}
                      {station.codec && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            {station.codec}
                            {station.bitrate ? ` ${station.bitrate}k` : ""}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <span>{isEn ? "Ready to tune" : "Έτοιμο για συντονισμό"}</span>
                  )}
                </div>

                <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink)] truncate">
                  {station ? station.name : isEn ? "Select a station" : "Επίλεξε έναν σταθμό"}
                </h2>

                <div className="mt-1 flex items-center gap-2 min-w-0">
                  {streamError ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--record)] truncate">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {streamError}
                    </span>
                  ) : isBuffering ? (
                    <span className="text-sm text-[var(--accent)] truncate">
                      {isEn ? "Connecting to live broadcast..." : "Σύνδεση στη ζωντανή εκπομπή..."}
                    </span>
                  ) : nowPlayingTitle ? (
                    <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--accent-strong)] truncate">
                      <Disc3 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{nowPlayingTitle}</span>
                    </span>
                  ) : station && isPlaying ? (
                    <span className="text-sm text-[var(--ink-muted)] truncate">
                      {isEn ? "Live broadcast" : "Ζωντανή μετάδοση"} · {station.tags.slice(0, 3).join(", ") || (isEn ? "Radio" : "Ραδιόφωνο")}
                    </span>
                  ) : (
                    <span className="text-sm text-[var(--ink-muted)] truncate">
                      {isEn
                        ? "Press Play or pick a station with AI"
                        : "Πάτα Αναπαραγωγή ή διάλεξε σταθμό με το AI"}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Primary Controls Cluster */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              {/* Prev / Play-Pause / Next */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onPrev}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  aria-label={isEn ? "Previous station" : "Προηγούμενος σταθμός"}
                  title={isEn ? "Previous station" : "Προηγούμενος σταθμός"}
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onPlayPause}
                  className="w-13 h-13 rounded-full flex items-center justify-center bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-strong)] shadow-lg transition-transform active:scale-95 cursor-pointer"
                  aria-label={isPlaying ? (isEn ? "Pause" : "Παύση") : isEn ? "Play" : "Αναπαραγωγή"}
                  title={isPlaying ? (isEn ? "Pause" : "Παύση") : isEn ? "Play" : "Αναπαραγωγή"}
                >
                  {isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  aria-label={isEn ? "Next station" : "Επόμενος σταθμός"}
                  title={isEn ? "Next station" : "Επόμενος σταθμός"}
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                {onStop && (
                  <button
                    type="button"
                    onClick={onStop}
                    disabled={!station || (!isPlaying && !isBuffering)}
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--record)] hover:border-[var(--record)]/60 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    aria-label={isEn ? "Stop" : "Στοπ"}
                    title={isEn ? "Stop" : "Στοπ"}
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                )}
              </div>

              {/* Record Show Button (with Live Timer & Mini Tape Reels!) */}
              <button
                type="button"
                onClick={onToggleRecord}
                disabled={!station}
                className={`h-10 px-3.5 rounded-lg border flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isRecording
                    ? "bg-[var(--record)] text-white border-transparent"
                    : "bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-hover)]"
                }`}
                title={
                  isDirectFallback
                    ? isEn
                      ? "This station plays in direct mode"
                      : "Αυτός ο σταθμός παίζει σε απευθείας λειτουργία"
                    : isRecording
                    ? isEn
                      ? "Stop and save recording"
                      : "Διακοπή και αποθήκευση ηχογράφησης"
                    : isEn
                    ? "Start recording broadcast"
                    : "Έναρξη ηχογράφησης εκπομπής"
                }
              >
                {isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span className="font-mono tabular-nums">{formatDuration(recordingSeconds)}</span>
                  </>
                ) : (
                  <>
                    <Circle className="w-3.5 h-3.5 text-[var(--record)] fill-current" />
                    <span>{isEn ? "Record" : "Ηχογράφηση"}</span>
                  </>
                )}
              </button>

              {/* Favorite + Folder Picker */}
              {station && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCatPicker((prev) => !prev)}
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                      isFavorite
                        ? "bg-[var(--surface-hover)] border-[var(--needle)] text-[var(--needle)]"
                        : "bg-[var(--surface)] border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                    }`}
                    aria-label={isEn ? "Save to favorites" : "Αποθήκευση στα αγαπημένα"}
                    title={isEn ? "Favorites & folder" : "Αγαπημένα & φάκελος"}
                  >
                    <Heart className={`w-4 h-4 ${isFavorite ? "fill-current" : ""}`} />
                  </button>

                  {showCatPicker && (
                    <div
                      className="absolute right-0 top-12 z-40 w-52 rounded-lg bg-[var(--canvas-elevated)] border border-[var(--border-strong)] shadow-xl p-1.5"
                      onMouseLeave={() => setShowCatPicker(false)}
                    >
                      <div className="px-2 py-1 text-[11px] text-[var(--ink-subtle)]">
                        {isEn ? "Favorites folder" : "Φάκελος αγαπημένων"}
                      </div>
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            onToggleFavorite(station, cat.id);
                            setShowCatPicker(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded text-xs cursor-pointer flex items-center justify-between ${
                            isFavorite && favoriteCategoryId === cat.id
                              ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                              : "text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                          }`}
                        >
                          <span className="truncate">{getLocalizedCategoryName(cat, lang)}</span>
                          {isFavorite && favoriteCategoryId === cat.id && <span>✓</span>}
                        </button>
                      ))}
                      {isFavorite && (
                        <button
                          type="button"
                          onClick={() => {
                            onToggleFavorite(station, favoriteCategoryId || "general");
                            setShowCatPicker(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 mt-1 border-t border-[var(--border)] rounded text-xs text-[var(--record)] hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          {isEn ? "Remove" : "Αφαίρεση"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* EQ & Sleep Timer Toggle */}
              <button
                type="button"
                onClick={() => setShowEq((prev) => !prev)}
                className={`h-10 px-3 rounded-lg border flex items-center gap-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showEq
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent font-semibold"
                    : "bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                }`}
                aria-expanded={showEq}
                title={isEn ? "Equalizer & Sleep Timer" : "Ισοσταθμιστής & Χρονοδιακόπτης"}
              >
                <Sliders className="w-4 h-4" />
                <span className="hidden sm:inline">EQ</span>
              </button>

              {/* 1 Song Per Station Toggle */}
              {onTogglePerSong && (
                <button
                  type="button"
                  onClick={onTogglePerSong}
                  aria-pressed={perSongEnabled}
                  className={`h-10 px-3 rounded-lg border flex items-center gap-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    perSongEnabled
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent font-semibold shadow-sm"
                      : "bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                  }`}
                  title={
                    isEn
                      ? "Switch station after each song (On / Off)"
                      : "Αλλαγή σταθμού μετά από κάθε τραγούδι (Ενεργό / Ανενεργό)"
                  }
                >
                  <Repeat1 className="w-4 h-4" />
                  <span>{isEn ? "1 Song" : "1 Τραγούδι"}</span>
                </button>
              )}

              {/* Volume Control */}
              <div className="flex items-center gap-2 pl-1 w-28 sm:w-32">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                  aria-label={muted ? (isEn ? "Unmute" : "Άρση σίγασης") : isEn ? "Mute" : "Σίγαση"}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  className="retro-range w-full"
                  aria-label={isEn ? "Volume" : "Ένταση ήχου"}
                />
              </div>
            </div>
          </div>

          {/* Active Cassette Tape Strip while recording */}
          {isRecording && (
            <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--surface-sunk)] border border-[var(--border)]">
                  <svg viewBox="0 0 24 24" className="w-5 h-5 tape-spin text-[var(--accent)]" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <circle cx="12" cy="12" r="3" fill="currentColor" />
                    <line x1="12" y1="3" x2="12" y2="7" stroke="currentColor" strokeWidth="1.8" />
                    <line x1="4.2" y1="16.5" x2="7.7" y2="14.5" stroke="currentColor" strokeWidth="1.8" />
                    <line x1="19.8" y1="16.5" x2="16.3" y2="14.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                  <span className="text-xs font-mono text-[var(--ink-muted)]">TAPE</span>
                  <svg viewBox="0 0 24 24" className="w-5 h-5 tape-spin text-[var(--accent)]" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <circle cx="12" cy="12" r="3" fill="currentColor" />
                    <line x1="12" y1="3" x2="12" y2="7" stroke="currentColor" strokeWidth="1.8" />
                    <line x1="4.2" y1="16.5" x2="7.7" y2="14.5" stroke="currentColor" strokeWidth="1.8" />
                    <line x1="19.8" y1="16.5" x2="16.3" y2="14.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                </div>
                <div className="text-xs">
                  <div className="font-semibold text-[var(--ink)]">
                    {isEn ? "Recording broadcast in progress" : "Εγγραφή εκπομπής σε εξέλιξη"}
                  </div>
                  <div className="text-[var(--ink-muted)] truncate max-w-md">
                    {nowPlayingTitle || station?.name}
                  </div>
                </div>
              </div>
              <span className="font-mono text-sm tabular-nums text-[var(--record)] font-semibold">
                {formatDuration(recordingSeconds)}
              </span>
            </div>
          )}

          {/* Post-recording Instant Download & Archive Strip */}
          {!isRecording && lastSavedRecording && (
            <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-md bg-[var(--accent)]/15 border border-[var(--accent)]/40 flex items-center justify-center shrink-0 text-[var(--accent)]">
                  <Download className="w-4 h-4" />
                </div>
                <div className="min-w-0 text-xs">
                  <div className="font-semibold text-[var(--ink)] truncate">
                    {isEn ? "Recording saved locally" : "Η ηχογράφηση αποθηκεύτηκε"}
                  </div>
                  <div className="text-[var(--ink-muted)] truncate max-w-md">
                    {lastSavedRecording.trackTitle} ·{" "}
                    <span className="font-mono tabular-nums">
                      {formatDuration(lastSavedRecording.durationSec)}
                    </span>{" "}
                    ·{" "}
                    <span className="font-mono tabular-nums">
                      {formatBytes(lastSavedRecording.sizeBytes)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {onDownloadLastRecording && (
                  <button
                    type="button"
                    onClick={() => onDownloadLastRecording(lastSavedRecording)}
                    className="h-8 px-3 rounded-md bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-strong)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? "Download" : "Λήψη"}</span>
                  </button>
                )}
                {onOpenRecordingsArchive && (
                  <button
                    type="button"
                    onClick={onOpenRecordingsArchive}
                    className="h-8 px-3 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{isEn ? "Archive" : "Αρχείο"}</span>
                  </button>
                )}
                {onDismissLastRecording && (
                  <button
                    type="button"
                    onClick={onDismissLastRecording}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                    aria-label={isEn ? "Dismiss saved recording notice" : "Κλείσιμο ειδοποίησης εγγραφής"}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Collapsible 5-Band EQ & Sleep Timer */}
          {showEq && (
            <EqualizerPanel
              gains={eqGains}
              activePresetId={activeEqPresetId}
              onChangeGain={onChangeEqGain}
              onApplyPreset={onApplyEqPreset}
              sleepSecondsLeft={sleepSecondsLeft}
              onSetSleepTimer={onSetSleepTimer}
              isDirectFallback={isDirectFallback}
              lang={lang}
            />
          )}
        </div>
      </div>
    </section>
  );
};
