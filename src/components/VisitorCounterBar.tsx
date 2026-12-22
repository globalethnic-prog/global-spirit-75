import React, { useEffect, useState } from "react";
import { ChevronRight, Globe, Radio, Users, X } from "lucide-react";
import { getCountryFlag } from "../data/presets";
import { formatGreekCount } from "../lib/visitorAnalytics";
import { useVisitorStats } from "../lib/useVisitorStats";
import { getLocalizedCountryName, UI_STRINGS, type AppLang } from "../lib/i18n";

interface VisitorCounterBarProps {
  lang?: AppLang;
  onCountryDetected?: (countryCode: string) => void;
}

export function VisitorCounterBar({
  lang = "el",
  onCountryDetected,
}: VisitorCounterBarProps) {
  const t = UI_STRINGS[lang];
  const { isLoading, totalVisits, onlineCount, countries, activeCountries, myCountry, error } =
    useVisitorStats();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (myCountry?.countryCode && onCountryDetected) {
      onCountryDetected(myCountry.countryCode);
    }
  }, [myCountry?.countryCode, onCountryDetected]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const topCountries = countries.slice(0, 3);
  const countrySum = countries.reduce((acc, c) => acc + c.visits, 0);
  const totalBase = Math.max(totalVisits, countrySum, 1);

  return (
    <>
      <section
        aria-label={t.visitorAria}
        className="rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border)] px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0 text-xs sm:text-sm">
          {/* Real-time online indicator */}
          <div className="inline-flex items-center gap-2 shrink-0" aria-live="polite">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-65"
                style={{ backgroundColor: "var(--stereo)" }}
              />
              <span
                className="relative inline-flex rounded-full h-2.5 w-2.5"
                style={{ backgroundColor: "var(--stereo)" }}
              />
            </span>
            <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
              {isLoading ? "…" : formatGreekCount(onlineCount)}
            </span>
            <span className="text-[var(--ink-muted)] text-xs">{t.onlineNow}</span>
          </div>

          <span className="hidden sm:inline text-[var(--border-strong)]" aria-hidden="true">
            |
          </span>

          {/* Persistent all-time visits */}
          <div className="inline-flex items-center gap-1.5 shrink-0">
            <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
              {isLoading ? "…" : formatGreekCount(totalVisits)}
            </span>
            <span className="text-[var(--ink-muted)] text-xs">{t.totalVisits}</span>
          </div>

          {/* Inline top country flags on wider screens */}
          {topCountries.length > 0 && (
            <>
              <span className="hidden md:inline text-[var(--border-strong)]" aria-hidden="true">
                |
              </span>
              <div className="hidden md:flex items-center gap-2.5 text-xs text-[var(--ink-muted)]">
                {topCountries.map((c) => {
                  const flag = c.countryCode !== "XX" ? getCountryFlag(c.countryCode) : "";
                  const label = getLocalizedCountryName(c.countryCode, lang, c.countryName);
                  return (
                    <span
                      key={c.countryCode}
                      className="inline-flex items-center gap-1 whitespace-nowrap"
                      title={label}
                    >
                      {flag ? (
                        <span aria-hidden="true">{flag}</span>
                      ) : (
                        <Globe className="w-3.5 h-3.5 text-[var(--ink-subtle)]" />
                      )}
                      <span className="hidden lg:inline">{label}</span>
                      <span className="font-mono tabular-nums text-[var(--ink)]">
                        {formatGreekCount(c.visits)}
                      </span>
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{t.byCountry}</span>
          {countries.length > 0 && (
            <span className="font-mono tabular-nums text-[var(--ink-muted)]">
              ({countries.length})
            </span>
          )}
          <ChevronRight className="w-3.5 h-3.5 opacity-75" />
        </button>
      </section>

      {/* Country Breakdown Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="visitor-stats-modal-title"
        >
          <div
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="visitor-stats-modal-title"
                    className="font-display text-lg font-semibold text-[var(--ink)] leading-tight"
                  >
                    {t.modalTitle}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] truncate">{t.modalSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.closeStats}
                className="h-8 w-8 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto retro-scroll space-y-5">
              {error && (
                <div className="rounded-lg border border-[var(--record)]/35 bg-[var(--record)]/10 px-3.5 py-2.5 text-xs text-[var(--ink)]">
                  {error}
                </div>
              )}

              {/* KPI Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[var(--surface)] border border-[var(--border)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                    <span
                      className="h-2 w-2 rounded-full inline-block"
                      style={{ backgroundColor: "var(--stereo)" }}
                    />
                    <span>{t.onlineNow}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ink)]">
                    {isLoading ? "…" : formatGreekCount(onlineCount)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-subtle)]">
                    {activeCountries.length === 1
                      ? t.activeCountrySingular
                      : `${activeCountries.length} ${t.activeCountryPlural}`}
                  </div>
                </div>

                <div className="rounded-lg bg-[var(--surface)] border border-[var(--border)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                    <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>{t.totalVisits}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ink)]">
                    {isLoading ? "…" : formatGreekCount(totalVisits)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-subtle)]">
                    {countries.length === 1
                      ? t.totalCountrySingular
                      : `${countries.length} ${t.totalCountryPlural}`}
                  </div>
                </div>
              </div>

              {/* Active Right Now by Country */}
              {activeCountries.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    {t.liveNowByCountry}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {activeCountries.map((ac) => {
                      const flag = ac.countryCode !== "XX" ? getCountryFlag(ac.countryCode) : "";
                      const label = getLocalizedCountryName(ac.countryCode, lang, ac.countryName);
                      return (
                        <div
                          key={ac.countryCode}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--surface-sunk)] border border-[var(--border)] text-xs"
                        >
                          {flag ? (
                            <span aria-hidden="true">{flag}</span>
                          ) : (
                            <Globe className="w-3.5 h-3.5 text-[var(--ink-subtle)]" />
                          )}
                          <span className="text-[var(--ink)]">{label}</span>
                          <span
                            className="font-mono font-semibold tabular-nums"
                            style={{ color: "var(--stereo)" }}
                          >
                            {formatGreekCount(ac.count)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* All-Time Country Ranking */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    {t.totalByCountry}
                  </h3>
                  {myCountry && (
                    <span className="text-[11px] text-[var(--ink-subtle)]">
                      {t.yourCountry}{" "}
                      <span className="text-[var(--ink)] font-medium">
                        {myCountry.countryCode !== "XX"
                          ? `${getCountryFlag(myCountry.countryCode)} `
                          : ""}
                        {getLocalizedCountryName(myCountry.countryCode, lang, myCountry.countryName)}
                      </span>
                    </span>
                  )}
                </div>

                {countries.length > 0 ? (
                  <ul className="space-y-2">
                    {countries.map((c) => {
                      const pct = Math.max(2, Math.round((c.visits / totalBase) * 100));
                      const exactPct = ((c.visits / totalBase) * 100).toFixed(
                        c.visits / totalBase < 0.01 ? 1 : 0
                      );
                      const flag = c.countryCode !== "XX" ? getCountryFlag(c.countryCode) : "";
                      const label = getLocalizedCountryName(c.countryCode, lang, c.countryName);
                      const isMine = myCountry?.countryCode === c.countryCode;

                      return (
                        <li
                          key={c.countryCode}
                          className={`rounded-lg border px-3 py-2.5 space-y-1.5 ${
                            isMine
                              ? "bg-[var(--surface-hover)] border-[var(--accent)]/50"
                              : "bg-[var(--surface)] border-[var(--border)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <div className="flex items-center gap-2 min-w-0">
                              {flag ? (
                                <span className="text-base leading-none shrink-0" aria-hidden="true">
                                  {flag}
                                </span>
                              ) : (
                                <Globe className="w-4 h-4 text-[var(--ink-subtle)] shrink-0" />
                              )}
                              <span className="font-medium text-[var(--ink)] truncate">
                                {label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-xs">
                              <span className="text-[var(--ink-subtle)]">{exactPct}%</span>
                              <span className="font-semibold text-[var(--ink)]">
                                {formatGreekCount(c.visits)}
                              </span>
                            </div>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[var(--surface-sunk)] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: "var(--accent)",
                              }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--ink-muted)]">
                    {t.recordingFirstVisits}
                  </div>
                )}
              </div>

              {/* Persistence explanation */}
              <p className="text-[11px] text-[var(--ink-subtle)] leading-relaxed pt-1 border-t border-[var(--border)]">
                {t.persistenceNote}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
