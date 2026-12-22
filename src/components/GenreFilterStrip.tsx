import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CURATED_GENRES } from "../data/presets";
import { GENRE_LABEL_EN, UI_STRINGS, type AppLang } from "../lib/i18n";

interface GenreFilterStripProps {
  selectedGenre: string;
  onSelectGenre: (tag: string) => void;
  lang?: AppLang;
}

export function GenreFilterStrip({
  selectedGenre,
  onSelectGenre,
  lang = "el",
}: GenreFilterStripProps) {
  const t = UI_STRINGS[lang];
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setHasOverflow(maxScroll > 2);
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollState();
    const rafId = window.requestAnimationFrame(updateScrollState);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    }

    window.addEventListener("resize", updateScrollState);

    let cancelled = false;
    document.fonts?.ready
      ?.then(() => {
        if (!cancelled) updateScrollState();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const activeChip = el.querySelector<HTMLButtonElement>(
      `[data-genre-tag="${selectedGenre.replace(/"/g, '\\"')}"]`
    );
    if (!activeChip) return;

    const chipLeft = activeChip.offsetLeft;
    const chipRight = chipLeft + activeChip.offsetWidth;
    const viewLeft = el.scrollLeft;
    const viewRight = viewLeft + el.clientWidth;
    const padding = 16;

    if (chipLeft < viewLeft + padding) {
      el.scrollTo({ left: Math.max(0, chipLeft - padding), behavior: "smooth" });
    } else if (chipRight > viewRight - padding) {
      el.scrollTo({
        left: chipRight - el.clientWidth + padding,
        behavior: "smooth",
      });
    }
  }, [selectedGenre]);

  const scrollStrip = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.7));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <div
      className="flex items-center gap-1.5 min-w-0"
      role="region"
      aria-label={t.genresAria}
    >
      {hasOverflow && (
        <button
          type="button"
          onClick={() => scrollStrip(-1)}
          disabled={!canScrollLeft}
          aria-label={t.scrollGenresLeft}
          title={t.prevGenres}
          className="h-8 w-8 mb-1.5 rounded-md bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] hover:text-[var(--accent-strong)] active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-[var(--border-strong)] disabled:hover:bg-[var(--surface)] disabled:hover:text-[var(--ink)]"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      <div className="relative min-w-0 flex-1">
        {canScrollLeft && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[var(--canvas)] to-transparent z-10"
          />
        )}

        <div
          ref={scrollRef}
          onScroll={updateScrollState}
          className="flex items-center gap-1.5 overflow-x-auto retro-scroll scroll-smooth pb-1.5"
        >
          <button
            type="button"
            data-genre-tag="all"
            aria-pressed={selectedGenre === "all"}
            onClick={() => onSelectGenre("all")}
            className={`px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedGenre === "all"
                ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                : "bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] border border-[var(--border)]"
            }`}
          >
            {t.allGenres}
          </button>
          {CURATED_GENRES.map((g) => (
            <button
              key={g.tag}
              type="button"
              data-genre-tag={g.tag}
              aria-pressed={selectedGenre === g.tag}
              onClick={() => onSelectGenre(g.tag)}
              className={`px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedGenre === g.tag
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                  : "bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] border border-[var(--border)]"
              }`}
            >
              {lang === "en" ? GENRE_LABEL_EN[g.tag] || g.label : g.label}
            </button>
          ))}
        </div>

        {canScrollRight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--canvas)] to-transparent z-10"
          />
        )}
      </div>

      {hasOverflow && (
        <button
          type="button"
          onClick={() => scrollStrip(1)}
          disabled={!canScrollRight}
          aria-label={t.scrollGenresRight}
          title={t.nextGenres}
          className="h-8 w-8 mb-1.5 rounded-md bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] hover:text-[var(--accent-strong)] active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-[var(--border-strong)] disabled:hover:bg-[var(--surface)] disabled:hover:text-[var(--ink)]"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
