import React, { useRef, useState } from "react";
import type { RadioBand, Station } from "../types/radio";
import { BAND_ORDER, BAND_SPECS, getStationBandPosition } from "../data/presets";
import { BAND_EN, type AppLang } from "../lib/i18n";

interface TuningDialProps {
  band: RadioBand;
  onChangeBand: (band: RadioBand) => void;
  frequency: number;
  isPlaying: boolean;
  isBuffering: boolean;
  isRecording: boolean;
  bars: number[];
  stationName?: string;
  queueStations: Station[];
  currentStationId?: string;
  onTuneStation: (station: Station) => void;
  programBanner?: string | null;
  lang?: AppLang;
}

export const TuningDial: React.FC<TuningDialProps> = ({
  band,
  onChangeBand,
  frequency,
  isPlaying,
  isBuffering,
  isRecording,
  bars,
  stationName,
  queueStations,
  currentStationId,
  onTuneStation,
  programBanner,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const spec = BAND_SPECS[band];
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewFreq, setPreviewFreq] = useState<number | null>(null);

  const displayedFreq = previewFreq ?? frequency;
  const clampedFreq = Math.max(spec.min, Math.min(spec.max, displayedFreq));
  const needlePct = ((clampedFreq - spec.min) / (spec.max - spec.min)) * 100;

  const findNearestStation = (targetFreq: number): Station | null => {
    if (queueStations.length === 0) return null;
    let best = queueStations[0];
    let bestDiff = Infinity;
    for (const st of queueStations) {
      const pos = getStationBandPosition(st.id, band);
      const diff = Math.abs(pos - targetFreq);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = st;
      }
    }
    return best;
  };

  const getFreqFromClientX = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return frequency;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const val = spec.min + ratio * (spec.max - spec.min);
    return Number((Math.round(val / spec.step) * spec.step).toFixed(spec.decimals));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    setPreviewFreq(getFreqFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setPreviewFreq(getFreqFromClientX(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const finalFreq = getFreqFromClientX(e.clientX);
    setIsDragging(false);
    setPreviewFreq(null);
    const nearest = findNearestStation(finalFreq);
    if (nearest) {
      onTuneStation(nearest);
    }
  };

  return (
    <div className="dial-window relative rounded-md border border-black/45 px-4 py-3 overflow-hidden select-none">
      {/* Subtle top reflection */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-white/10 to-transparent"
        aria-hidden="true"
      />

      {/* Top row: Band Selector Buttons + Live Stereo / Freq Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-mono tracking-wider">
        <div className="flex items-center gap-1" role="tablist" aria-label={isEn ? "Select frequency band" : "Επιλογή μπάντας συχνοτήτων"}>
          {BAND_ORDER.map((b) => {
            const active = band === b;
            return (
              <button
                key={b}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeBand(b)}
                title={isEn ? BAND_EN[b]?.description || BAND_SPECS[b].descriptionGreek : BAND_SPECS[b].descriptionGreek}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#f5b642] text-[#1a1208]"
                    : "text-[#f4d08a]/55 hover:text-[#f4d08a] hover:bg-white/5"
                }`}
              >
                {BAND_SPECS[b].label}
              </button>
            );
          })}
          <span
            className={`ml-2 transition-colors duration-200 hidden sm:inline ${
              isPlaying && !isBuffering ? "text-[var(--stereo)] font-semibold" : "text-[#f4d08a]/35"
            }`}
          >
            {isBuffering ? (isEn ? "TUNING" : "ΣΥΝΤΟΝΙΣΜΟΣ") : isPlaying ? "STEREO" : "STANDBY"}
          </span>
          {isRecording && (
            <span className="ml-1 inline-flex items-center gap-1 text-[#ff6b57] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444] animate-pulse" />
              REC
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[#f7dca2] tabular-nums">
          <span className="text-sm font-semibold">{clampedFreq.toFixed(spec.decimals)}</span>
          <span className="text-[10px] opacity-70">{spec.unit}</span>
        </div>
      </div>

      {/* Main Interactive Analog Frequency Scale */}
      <div className="relative flex flex-col justify-between">
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            setIsDragging(false);
            setPreviewFreq(null);
          }}
          className="relative h-10 cursor-ew-resize touch-none"
          title={isEn ? "Drag or click along the dial to tune a station" : "Σύρε ή κάνε κλικ στη μπάντα για να συντονίσεις σταθμό"}
          aria-label={isEn ? `${BAND_EN[band]?.fullName || spec.fullNameGreek} scale` : `Κλίμακα ${spec.fullNameGreek}`}
        >
          {/* Station Marker Pips along the dial */}
          {queueStations.slice(0, 36).map((st) => {
            const pos = getStationBandPosition(st.id, band);
            const left = ((pos - spec.min) / (spec.max - spec.min)) * 100;
            const isCurr = st.id === currentStationId;
            return (
              <span
                key={st.id}
                className="absolute bottom-1 w-1 h-1 rounded-full -translate-x-1/2 pointer-events-none"
                style={{
                  left: `${left}%`,
                  backgroundColor: isCurr ? "var(--stereo)" : "rgba(249, 223, 165, 0.35)",
                  transform: `translateX(-50%) scale(${isCurr ? 1.5 : 1})`,
                }}
              />
            );
          })}

          {/* Major Frequency Numbers */}
          {spec.marks.map((mark) => {
            const left = ((mark - spec.min) / (spec.max - spec.min)) * 100;
            return (
              <div
                key={mark}
                className="absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center justify-between pointer-events-none"
                style={{ left: `${left}%` }}
              >
                <span className="text-xs sm:text-[13px] font-display font-medium text-[#f9dfa5] tabular-nums leading-none drop-shadow-[0_0_6px_rgba(245,166,35,0.45)]">
                  {mark}
                </span>
                <span className="w-px h-2.5 bg-[#f9dfa5]/70" />
              </div>
            );
          })}

          {/* Minor Tick Marks */}
          {Array.from({ length: 33 }).map((_, idx) => {
            const left = (idx / 32) * 100;
            return (
              <span
                key={idx}
                className="absolute bottom-0 w-px h-1.5 bg-[#f9dfa5]/25 -translate-x-1/2 pointer-events-none"
                style={{ left: `${left}%` }}
              />
            );
          })}

          {/* Gliding Crimson Tuning Needle */}
          <div
            className="absolute -top-0.5 -bottom-3 w-[2.5px] -translate-x-1/2 bg-[var(--needle)] shadow-[0_0_10px_rgba(228,75,54,0.85)] z-10 pointer-events-none"
            style={{
              left: `${needlePct}%`,
              transition: isDragging ? "none" : "left 460ms cubic-bezier(0.16, 1, 0.3, 1)",
            }}
            aria-hidden="true"
          >
            <div className="w-2.5 h-2.5 -ml-[3.75px] -mt-0.5 rounded-sm bg-[var(--needle)]" />
          </div>
        </div>

        {/* Lower Baseline: Station/Program Readout + Mini Real-Time Spectrum */}
        <div className="flex items-end justify-between gap-4 border-t border-[#f9dfa5]/25 pt-1.5 mt-1">
          <div className="min-w-0 flex-1 flex items-center gap-2 text-[11px] font-mono">
            <span className="text-[#f4d08a]/75 truncate">
              {isDragging && previewFreq !== null
                ? `${isEn ? "Tuning" : "Συντονισμός"}: ${findNearestStation(previewFreq)?.name || "..."}`
                : stationName || (isEn ? "Drag the needle to tune" : "Σύρε τη βελόνα για συντονισμό")}
            </span>
            {programBanner && !isDragging && (
              <span className="text-[var(--stereo)] truncate hidden md:inline">
                · {programBanner}
              </span>
            )}
          </div>

          <div className="flex items-end gap-[3px] h-3.5 shrink-0" aria-hidden="true">
            {bars.slice(0, 14).map((val, i) => {
              const heightPct = isPlaying ? Math.max(14, Math.round(val * 100)) : 12;
              return (
                <span
                  key={i}
                  className="w-[3px] rounded-[1px] transition-transform duration-100 origin-bottom"
                  style={{
                    height: "100%",
                    transform: `scaleY(${heightPct / 100})`,
                    backgroundColor: val > 0.72 ? "var(--needle)" : "var(--accent)",
                    opacity: isPlaying ? 0.92 : 0.25,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
