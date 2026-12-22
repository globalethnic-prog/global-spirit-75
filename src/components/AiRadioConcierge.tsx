import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Compass,
  Loader2,
  Mic,
  Play,
  Radio,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import type {
  AiSearchResult,
  FavoriteCategory,
  SavedAiSearch,
  SavedFavorite,
  Station,
} from "../types/radio";
import { AI_PROMPT_SUGGESTIONS } from "../data/presets";
import { AI_PROMPT_SUGGESTIONS_EN, type AppLang } from "../lib/i18n";
import { StationCard } from "./StationCard";

interface AiRadioConciergeProps {
  currentStation: Station | null;
  isPlaying: boolean;
  favoritesMap: Record<string, SavedFavorite>;
  categories: FavoriteCategory[];
  result: AiSearchResult | null;
  isLoading: boolean;
  error: string | null;
  savedSearches?: SavedAiSearch[];
  onSearch: (query: string) => void;
  onPlayStation: (station: Station, listContext?: Station[]) => void;
  onStartProgram?: (result: AiSearchResult) => void;
  onToggleSaveSearch?: (result: AiSearchResult) => void;
  onPlaySavedSearch?: (item: SavedAiSearch) => void;
  onOpenSavedSearch?: (item: SavedAiSearch) => void;
  onDeleteSavedSearch?: (id: string) => void;
  onToggleFavorite: (station: Station, categoryId: string) => void;
  onOpenVoice?: () => void;
  lang?: AppLang;
}

function normalizeQueryKey(query: string): string {
  return query.trim().replace(/\s+/g, " ").toLowerCase();
}

export const AiRadioConcierge: React.FC<AiRadioConciergeProps> = ({
  currentStation,
  isPlaying,
  favoritesMap,
  categories,
  result,
  isLoading,
  error,
  savedSearches = [],
  onSearch,
  onPlayStation,
  onStartProgram,
  onToggleSaveSearch,
  onPlaySavedSearch,
  onOpenSavedSearch,
  onDeleteSavedSearch,
  onToggleFavorite,
  onOpenVoice,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const prompts = isEn ? AI_PROMPT_SUGGESTIONS_EN : AI_PROMPT_SUGGESTIONS;
  const [input, setInput] = useState(result?.query || "");

  useEffect(() => {
    if (result?.query) {
      setInput(result.query);
    }
  }, [result?.query]);

  const isCurrentResultSaved = result
    ? savedSearches.some(
        (item) => normalizeQueryKey(item.query) === normalizeQueryKey(result.query)
      )
    : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSearch(input.trim());
  };

  const handleQuickPrompt = (prompt: string) => {
    setInput(prompt);
    onSearch(prompt);
  };

  return (
    <div className="space-y-6">
      {/* Main AI Request Console */}
      <div className="rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border)] p-5 sm:p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink)]">
              {isEn ? "AI Radio Guide" : "Ραδιοφωνικός Πλοηγός AI"}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--ink-muted)] leading-relaxed">
              {isEn
                ? "Type any country, city, genre, or mood — I will find and tune real live stations worldwide (or start an Auto-DJ program)."
                : "Γράψε ελεύθερα χώρα, πόλη, είδος ή διάθεση — και θα συντονιστώ σε αληθινούς ζωντανούς σταθμούς από όλο τον πλανήτη."}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--ink-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isEn
                  ? "e.g. Find jazz stations from Tokyo or rock auto-DJ from around the world..."
                  : "π.χ. Ψάξε σταθμούς jazz από Τόκιο ή έντεχνο από Θεσσαλονίκη..."
              }
              className="w-full h-12 pl-10 pr-12 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none focus:border-[var(--accent)]"
            />
            {onOpenVoice && (
              <button
                type="button"
                onClick={onOpenVoice}
                aria-label={isEn ? "AI voice search" : "Φωνητική αναζήτηση AI"}
                title={isEn ? "Voice search (EN / EL)" : "Φωνητική αναζήτηση (EL / EN)"}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[var(--accent)] hover:bg-[var(--accent)]/15 transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="h-12 px-6 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] font-semibold text-sm hover:bg-[var(--accent-strong)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isEn ? "Searching..." : "Αναζήτηση..."}
              </>
            ) : isEn ? (
              "Find stations"
            ) : (
              "Βρες σταθμούς"
            )}
          </button>
        </form>

        {/* Suggested natural language prompts */}
        <div className="mt-4">
          <div className="text-xs text-[var(--ink-subtle)] mb-2">
            {isEn ? "Try a search:" : "Δοκίμασε μία αναζήτηση:"}
          </div>
          <div className="flex flex-wrap gap-2">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleQuickPrompt(prompt)}
                className="px-3 py-1.5 rounded-md text-xs bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Saved AI Searches Library */}
      {savedSearches.length > 0 && (
        <section className="rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border)] p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                {isEn ? "Saved Searches" : "Αποθηκευμένες Αναζητήσεις"}
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--ink-subtle)]">
              {savedSearches.length}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedSearches.map((item) => {
              const modeLabel =
                item.plan.switchMode === "interval"
                  ? isEn
                    ? `Every ${item.plan.intervalMin || 15}′`
                    : `Ανά ${item.plan.intervalMin || 15}′`
                  : isEn
                    ? "Per song"
                    : "Ανά τραγούδι";

              return (
                <div
                  key={item.id}
                  className="rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] p-3.5 flex flex-col justify-between gap-3 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSavedSearch?.(item)}
                    className="text-left min-w-0 cursor-pointer group"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-sm text-[var(--ink)] group-hover:text-[var(--accent-strong)] truncate">
                        {item.label}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--ink-subtle)] shrink-0">
                        {item.stations.length} {isEn ? "st." : "στ."}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)] line-clamp-1">
                      “{item.query}”
                    </p>
                    <div className="mt-1 text-[11px] text-[var(--ink-subtle)]">
                      {modeLabel}
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]/70">
                    {onPlaySavedSearch && (
                      <button
                        type="button"
                        onClick={() => onPlaySavedSearch(item)}
                        className="h-8 px-3 rounded-md bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-strong)] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        {isEn ? "Play again" : "Παίξε ξανά"}
                      </button>
                    )}

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setInput(item.query);
                          onSearch(item.query);
                        }}
                        disabled={isLoading}
                        title={
                          isEn
                            ? "Refresh stations with AI"
                            : "Ανανέωση σταθμών με AI"
                        }
                        aria-label={
                          isEn
                            ? `Refresh ${item.label}`
                            : `Ανανέωση ${item.label}`
                        }
                        className="w-8 h-8 rounded-md bg-[var(--canvas-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      {onDeleteSavedSearch && (
                        <button
                          type="button"
                          onClick={() => onDeleteSavedSearch(item.id)}
                          title={isEn ? "Remove saved search" : "Διαγραφή αναζήτησης"}
                          aria-label={
                            isEn
                              ? `Delete ${item.label}`
                              : `Διαγραφή ${item.label}`
                          }
                          className="w-8 h-8 rounded-md bg-[var(--canvas-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--record)] hover:border-[var(--record)]/50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Error State */}
      {error && (
        <div className="rounded-lg bg-[var(--record)]/12 border border-[var(--record)]/35 px-4 py-3 text-sm text-[var(--ink)] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-[var(--record)] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* AI Result Section */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[74px] rounded-lg bg-[var(--surface)] border border-[var(--border)] animate-pulse"
            />
          ))}
        </div>
      )}

      {!isLoading && result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                  {result.plan.suggestedQueryLabel}
                </h3>
                {result.plan.startProgram && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent)]/15 text-[var(--accent)] text-[11px] font-medium">
                    <Radio className="w-3 h-3" />
                    {result.plan.switchMode === "interval"
                      ? `Auto-DJ ${result.plan.intervalMin || 15}′`
                      : isEn
                        ? "Auto-DJ · Per song"
                        : "Auto-DJ · Ανά τραγούδι"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-[var(--ink-muted)]">{result.plan.summaryGreek}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {result.stations.length > 0 && onToggleSaveSearch && (
                <button
                  type="button"
                  onClick={() => onToggleSaveSearch(result)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    isCurrentResultSaved
                      ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent-strong)]"
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                  }`}
                >
                  {isCurrentResultSaved ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      {isEn ? "Saved" : "Αποθηκεύτηκε"}
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      {isEn ? "Save search" : "Αποθήκευση"}
                    </>
                  )}
                </button>
              )}
              {result.stations.length > 0 && onStartProgram && (
                <button
                  type="button"
                  onClick={() => onStartProgram(result)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-strong)] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {isEn ? "Play program" : "Παίξε πρόγραμμα"}
                </button>
              )}
              <span className="text-xs font-mono tabular-nums text-[var(--ink-subtle)]">
                {result.stations.length} {isEn ? "stations" : "σταθμοί"}
              </span>
            </div>
          </div>

          {result.stations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {result.stations.map((st) => {
                const fav = favoritesMap[st.id];
                return (
                  <StationCard
                    key={st.id}
                    station={st}
                    isCurrent={currentStation?.id === st.id}
                    isPlaying={isPlaying}
                    isFavorite={Boolean(fav)}
                    favoriteCategoryId={fav?.categoryId}
                    categories={categories}
                    onPlay={(s) => onPlayStation(s, result.stations)}
                    onToggleFavorite={onToggleFavorite}
                    lang={lang}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--ink-muted)]">
              {isEn
                ? "No live stations found for this query. Try a broader genre or country."
                : "Δεν βρέθηκαν ζωντανοί σταθμοί για αυτή τη συνδυασμένη αναζήτηση. Δοκίμασε πιο γενικό είδος ή χώρα."}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
