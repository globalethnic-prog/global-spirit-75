import React from "react";
import { RotateCcw, Clock } from "lucide-react";
import { EQ_BANDS, EQ_PRESETS, formatDuration } from "../data/presets";
import { EQ_PRESET_EN, type AppLang } from "../lib/i18n";

interface EqualizerPanelProps {
  gains: [number, number, number, number, number];
  activePresetId: string;
  onChangeGain: (index: number, value: number) => void;
  onApplyPreset: (presetId: string) => void;
  sleepSecondsLeft: number | null;
  onSetSleepTimer: (minutes: number | null) => void;
  isDirectFallback: boolean;
  lang?: AppLang;
}

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({
  gains,
  activePresetId,
  onChangeGain,
  onApplyPreset,
  sleepSecondsLeft,
  onSetSleepTimer,
  isDirectFallback,
  lang = "el",
}) => {
  const isEn = lang === "en";
  return (
    <div className="mt-4 pt-4 border-t border-[var(--border)] grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 5-Band Equalizer */}
      <div className="lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <h4 className="font-display text-sm tracking-wide text-[var(--ink)]">
              {isEn ? "5-Band Equalizer" : "Ισοσταθμιστής 5 Ζωνών"}
            </h4>
            {isDirectFallback && (
              <span className="text-[11px] text-[var(--accent)]">
                {isEn
                  ? "(Direct stream — EQ works on proxied stations)"
                  : "(Απευθείας ροή — το EQ λειτουργεί σε proxied σταθμούς)"}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onApplyPreset("flat")}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isEn ? "Reset" : "Μηδενισμός"}
          </button>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePresetId === preset.id
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                  : "bg-[var(--surface-sunk)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              {isEn ? EQ_PRESET_EN[preset.id] || preset.label : preset.label}
            </button>
          ))}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-5 gap-3 sm:gap-5">
          {EQ_BANDS.map((band, idx) => (
            <div key={band.freq} className="flex flex-col items-center gap-1.5">
              <span className="font-mono text-[11px] tabular-nums text-[var(--accent)]">
                {gains[idx] > 0 ? `+${gains[idx].toFixed(1)}` : gains[idx].toFixed(1)} dB
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={gains[idx]}
                onChange={(e) => onChangeGain(idx, Number(e.target.value))}
                className="retro-range w-full"
                aria-label={`${isEn ? "Band" : "Ζώνη"} ${band.label}`}
              />
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">{band.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Sleep Timer */}
      <div className="lg:col-span-4 lg:border-l lg:border-[var(--border)] lg:pl-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            <h4 className="font-display text-sm tracking-wide text-[var(--ink)]">
              {isEn ? "Sleep Timer" : "Χρονοδιακόπτης Ύπνου"}
            </h4>
          </div>
          <p className="text-xs text-[var(--ink-muted)] mb-3 leading-relaxed">
            {isEn
              ? "Automatically stop playback after your selected number of minutes."
              : "Αυτόματη διακοπή της μουσικής μετά από όσα λεπτά επιλέξεις."}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {[15, 30, 45, 60, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onSetSleepTimer(mins)}
                className="px-3 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[var(--surface-sunk)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                {mins}′
              </button>
            ))}
            {sleepSecondsLeft !== null && (
              <button
                type="button"
                onClick={() => onSetSleepTimer(null)}
                className="px-3 py-1.5 text-xs rounded-md bg-[var(--record)]/20 text-[var(--record)] hover:bg-[var(--record)]/30 transition-colors cursor-pointer"
              >
                {isEn ? "Cancel" : "Ακύρωση"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 text-xs font-mono tabular-nums text-[var(--ink-subtle)]">
          {sleepSecondsLeft !== null
            ? `${isEn ? "Stopping in" : "Απενεργοποίηση σε"} ${formatDuration(sleepSecondsLeft)}`
            : isEn
            ? "Timer inactive"
            : "Ανενεργός χρονοδιακόπτης"}
        </div>
      </div>
    </div>
  );
};
