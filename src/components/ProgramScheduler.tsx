import React, { useState } from "react";
import {
  CalendarClock,
  Play,
  Plus,
  SkipForward,
  Square,
  Trash2,
  Repeat,
  Radio,
} from "lucide-react";
import type {
  FavoriteCategory,
  InstantRotationConfig,
  ProgramBlock,
  SavedFavorite,
} from "../types/radio";
import {
  CURATED_GENRES,
  FEATURED_COUNTRIES,
  PROGRAM_TEMPLATES,
  formatDuration,
  getCountryFlag,
  isTimeInBlock,
} from "../data/presets";
import {
  DEFAULT_BLOCK_TITLE_EN,
  PROGRAM_TEMPLATE_EN,
  getLocalizedCategoryName,
  getLocalizedCountryName,
  getLocalizedGenreLabel,
  type AppLang,
} from "../lib/i18n";

interface ProgramSchedulerProps {
  blocks: ProgramBlock[];
  schedulerEnabled: boolean;
  instantRotation: InstantRotationConfig;
  nextSwitchSeconds: number | null;
  activeBlockId: string | null;
  favorites: Record<string, SavedFavorite>;
  categories: FavoriteCategory[];
  trackSwitchStatus?: "listening" | "tracking" | "probing" | "fallback" | null;
  onToggleScheduler: () => void;
  onAddBlock: (block: Omit<ProgramBlock, "id">) => void;
  onToggleBlock: (id: string) => void;
  onDeleteBlock: (id: string) => void;
  onApplyTemplate: (blocks: Omit<ProgramBlock, "id">[], label: string) => void;
  onStartInstantRotation: (config: Omit<InstantRotationConfig, "active">) => void;
  onStopInstantRotation: () => void;
  onSkipRotationNow: () => void;
  onToggleRotationMode?: () => void;
  lang?: AppLang;
}

export const ProgramScheduler: React.FC<ProgramSchedulerProps> = ({
  blocks,
  schedulerEnabled,
  instantRotation,
  nextSwitchSeconds,
  activeBlockId,
  favorites,
  categories,
  trackSwitchStatus = null,
  onToggleScheduler,
  onAddBlock,
  onToggleBlock,
  onDeleteBlock,
  onApplyTemplate,
  onStartInstantRotation,
  onStopInstantRotation,
  onSkipRotationNow,
  onToggleRotationMode,
  lang = "el",
}) => {
  const isEn = lang === "en";
  // Instant Genre Auto-DJ state (-1 = smart switch when song ends)
  const [rotGenre, setRotGenre] = useState("jazz");
  const [rotCountry, setRotCountry] = useState("ALL");
  const [rotInterval, setRotInterval] = useState(-1);

  // New schedule block form state
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("15:00");
  const [genre, setGenre] = useState("jazz");
  const [countryCode, setCountryCode] = useState("ALL");
  const [rotateEveryMin, setRotateEveryMin] = useState(-1);

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawGenre = CURATED_GENRES.find((g) => g.tag === genre);
    const genreLabel = getLocalizedGenreLabel(genre, lang, rawGenre?.label);
    onAddBlock({
      title: title.trim() || (isEn ? `${genreLabel} Show` : `Εκπομπή ${genreLabel}`),
      startTime,
      endTime,
      genre,
      countryCode,
      rotateEveryMin,
      switchOnTrackEnd: rotateEveryMin === -1,
      enabled: true,
    });
    setTitle("");
    setShowNewForm(false);
  };

  const handleStartGenreRotation = () => {
    const rawGenre = CURATED_GENRES.find((g) => g.tag === rotGenre);
    const genreLabel = getLocalizedGenreLabel(rotGenre, lang, rawGenre?.label);
    const rawCountry = FEATURED_COUNTRIES.find((c) => c.code === rotCountry);
    const countryLabel =
      rotCountry === "ALL"
        ? isEn
          ? "Worldwide"
          : "Όλος ο κόσμος"
        : getLocalizedCountryName(rotCountry, lang, rawCountry?.label);
    const isTrackMode = rotInterval === -1;
    onStartInstantRotation({
      label: `${genreLabel} · ${countryLabel}`,
      genre: rotGenre,
      countryCode: rotCountry,
      intervalMin: isTrackMode ? 4 : rotInterval,
      switchMode: isTrackMode ? "track" : "interval",
    });
  };

  const handleStartFavoritesRotation = (catId: string, catName: string) => {
    const pool = Object.values(favorites)
      .filter((f) => catId === "all" || f.categoryId === catId)
      .map((f) => f.station.id);
    if (pool.length === 0) return;
    const isTrackMode = rotInterval === -1;
    onStartInstantRotation({
      label: isEn ? `Folder: ${catName}` : `Φάκελος: ${catName}`,
      genre: "all",
      countryCode: "ALL",
      intervalMin: isTrackMode ? 4 : rotInterval,
      switchMode: isTrackMode ? "track" : "interval",
      poolStationIds: pool,
    });
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Instant Auto-DJ Rotation by Genre */}
      <section className="rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border)] p-5 sm:p-6">
        <div className="flex flex-wrap lg:flex-nowrap items-start justify-between gap-4 mb-5">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0">
              <Repeat className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink)]">
                {isEn ? "Instant Auto-DJ Rotation" : "Άμεση Αυτόματη Εναλλαγή ανά Είδος"}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--ink-muted)] leading-relaxed max-w-2xl">
                {isEn
                  ? "Pick a genre and switch automatically when each song ends (catching the start of the next track when available) or on a fixed timer."
                  : "Διάλεξε είδος και άλλαζε σταθμό αυτόματα μόλις τελειώνει το τραγούδι (πιάνοντας αστραπιαία αρχή νέου τραγουδιού όπου είναι διαθέσιμο) ή ανά σταθερά λεπτά."}
              </p>
            </div>
          </div>

          {instantRotation.active && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSkipRotationNow}
                className="h-9 px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                {isEn ? "Next now" : "Επόμενος τώρα"}
              </button>
              <button
                type="button"
                onClick={onStopInstantRotation}
                className="h-9 px-3.5 rounded-lg bg-[var(--record)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                {isEn ? "Stop" : "Διακοπή"}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs text-[var(--ink-muted)] mb-1">
              {isEn ? "Music genre" : "Είδος μουσικής"}
            </label>
            <select
              value={rotGenre}
              onChange={(e) => setRotGenre(e.target.value)}
              className="w-full h-11 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            >
              {CURATED_GENRES.map((g) => (
                <option key={g.tag} value={g.tag}>
                  {getLocalizedGenreLabel(g.tag, lang, g.label)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[var(--ink-muted)] mb-1">
              {isEn ? "Country / Region" : "Χώρα / Περιοχή"}
            </label>
            <select
              value={rotCountry}
              onChange={(e) => setRotCountry(e.target.value)}
              className="w-full h-11 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="ALL">{isEn ? "All countries" : "Όλες οι χώρες"}</option>
              {FEATURED_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {getCountryFlag(c.code)} {getLocalizedCountryName(c.code, lang, c.label)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[var(--ink-muted)] mb-1">
              {isEn ? "Switch station" : "Αλλαγή σταθμού"}
            </label>
            <select
              value={rotInterval}
              onChange={(e) => setRotInterval(Number(e.target.value))}
              className="w-full h-11 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value={-1}>
                {isEn ? "When song ends (Smart)" : "Με το τέλος τραγουδιού"}
              </option>
              {[5, 10, 15, 20, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {isEn ? `Every ${m} min` : `Κάθε ${m} λεπτά`}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleStartGenreRotation}
            className="h-11 px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-strong)] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {isEn ? "Start Rotation" : "Έναρξη Ροής"}
          </button>
        </div>

        {/* Active rotation status line */}
        {instantRotation.active && (
          <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[var(--stereo)] font-semibold">
                {(() => {
                  const cleanLabel = isEn
                    ? instantRotation.label.replace("Όλος ο κόσμος", "Worldwide")
                    : instantRotation.label.replace("Worldwide", "Όλος ο κόσμος");
                  return instantRotation.switchMode === "track"
                    ? isEn
                      ? `Active flow: ${cleanLabel} · Per song`
                      : `Ενεργή ροή: ${cleanLabel} · Ανά τραγούδι`
                    : isEn
                      ? `Active flow: ${cleanLabel} · every ${instantRotation.intervalMin}′`
                      : `Ενεργή ροή: ${cleanLabel} · ανά ${instantRotation.intervalMin}′`;
                })()}
              </span>
              {onToggleRotationMode && (
                <button
                  type="button"
                  onClick={onToggleRotationMode}
                  className="px-2.5 py-1 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                >
                  {instantRotation.switchMode === "track"
                    ? isEn
                      ? "Switch to timer"
                      : "Αλλαγή σε χρονόμετρο"
                    : isEn
                      ? "Switch on song end"
                      : "Αλλαγή στο τέλος τραγουδιού"}
                </button>
              )}
            </div>

            <span className="font-mono tabular-nums text-[var(--ink-muted)]">
              {instantRotation.switchMode === "track"
                ? trackSwitchStatus === "probing"
                  ? isEn
                    ? "Scanning for a fresh song start..."
                    : "Αναζήτηση σταθμού στην αρχή τραγουδιού..."
                  : trackSwitchStatus === "tracking"
                    ? isEn
                      ? "Tracking song — switches automatically when it ends"
                      : "Παρακολούθηση κομματιού — αλλάζει μόλις τελειώσει"
                    : trackSwitchStatus === "fallback" && nextSwitchSeconds !== null
                      ? isEn
                        ? `No track info · switching in ${formatDuration(nextSwitchSeconds)}`
                        : `Χωρίς τίτλο κομματιού · αλλαγή σε ${formatDuration(nextSwitchSeconds)}`
                      : isEn
                        ? "Checking live track metadata..."
                        : "Έλεγχος ζωντανών στοιχείων κομματιού..."
                : nextSwitchSeconds !== null
                  ? isEn
                    ? `Next station switch in ${formatDuration(nextSwitchSeconds)}`
                    : `Επόμενη αλλαγή σταθμού σε ${formatDuration(nextSwitchSeconds)}`
                  : null}
            </span>
          </div>
        )}

        {/* Quick Favorites Folder Rotation */}
        {Object.keys(favorites).length > 0 && (
          <div className="mt-4 pt-4 border-t border-[var(--border)]">
            <div className="text-xs text-[var(--ink-subtle)] mb-2">
              {isEn
                ? "Or rotate automatically through your favorites:"
                : "Ή κάνε αυτόματη εναλλαγή μέσα από τα αγαπημένα σου:"}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleStartFavoritesRotation("all", isEn ? "All Favorites" : "Όλα τα Αγαπημένα")
                }
                className="px-3 py-1.5 rounded-md text-xs bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Radio className="w-3.5 h-3.5 text-[var(--accent)]" />
                {isEn ? "All favorites" : "Όλα τα αγαπημένα"} ({Object.keys(favorites).length})
              </button>
              {categories.map((cat) => {
                const count = Object.values(favorites).filter(
                  (f) => f.categoryId === cat.id
                ).length;
                if (count === 0) return null;
                const displayCatName = getLocalizedCategoryName(cat, lang);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleStartFavoritesRotation(cat.id, displayCatName)}
                    className="px-3 py-1.5 rounded-md text-xs bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {displayCatName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Daily Automated Program Schedule */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[var(--border)]">
          <div className="flex items-start gap-3">
            <CalendarClock className="w-5 h-5 text-[var(--accent)] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
                {isEn ? "Daily Broadcast Schedule" : "Ημερήσιο Πρόγραμμα Εκπομπών"}
              </h2>
              <p className="text-sm text-[var(--ink-muted)] mt-0.5">
                {isEn
                  ? "The receiver automatically switches genre and stations based on the time of day."
                  : "Ο δέκτης αλλάζει αυτόματα είδος και σταθμούς ανάλογα με την ώρα της ημέρας."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleScheduler}
              className={`h-10 px-4 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                schedulerEnabled
                  ? "bg-[var(--stereo)] text-[#071913] border-transparent"
                  : "bg-[var(--surface)] text-[var(--ink)] border-[var(--border-strong)] hover:border-[var(--accent)]"
              }`}
            >
              {schedulerEnabled
                ? isEn
                  ? "Schedule: Active"
                  : "Πρόγραμμα: Ενεργό"
                : isEn
                  ? "Enable Schedule"
                  : "Ενεργοποίηση Προγράμματος"}
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm((prev) => !prev)}
              className="h-10 px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {isEn ? "New slot" : "Νέα ζώνη"}
            </button>
          </div>
        </div>

        {/* Add New Schedule Block Form */}
        {showNewForm && (
          <form
            onSubmit={handleAddSubmit}
            className="rounded-xl bg-[var(--canvas-elevated)] border border-[var(--accent)]/50 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div className="lg:col-span-2">
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "Slot title" : "Τίτλος ζώνης"}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isEn ? "e.g. Afternoon Jazz" : "π.χ. Απογευματινή Jazz"}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "From" : "Από"}
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "To" : "Έως"}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "Genre" : "Είδος"}
              </label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              >
                {CURATED_GENRES.map((g) => (
                  <option key={g.tag} value={g.tag}>
                    {getLocalizedGenreLabel(g.tag, lang, g.label)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "Rotation" : "Εναλλαγή"}
              </label>
              <select
                value={rotateEveryMin}
                onChange={(e) => setRotateEveryMin(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value={-1}>
                  {isEn ? "When song ends" : "Τέλος τραγουδιού"}
                </option>
                <option value={0}>{isEn ? "Single station" : "Χωρίς αλλαγή"}</option>
                <option value={10}>{isEn ? "Every 10′" : "Κάθε 10′"}</option>
                <option value={15}>{isEn ? "Every 15′" : "Κάθε 15′"}</option>
                <option value={20}>{isEn ? "Every 20′" : "Κάθε 20′"}</option>
                <option value={30}>{isEn ? "Every 30′" : "Κάθε 30′"}</option>
                <option value={60}>{isEn ? "Every 60′" : "Κάθε 60′"}</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "Station country" : "Χώρα σταθμών"}
              </label>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="ALL">{isEn ? "All countries" : "Όλες οι χώρες"}</option>
                {FEATURED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {getCountryFlag(c.code)} {getLocalizedCountryName(c.code, lang, c.label)}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-4 h-10 rounded-lg text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                {isEn ? "Cancel" : "Ακύρωση"}
              </button>
              <button
                type="submit"
                className="px-5 h-10 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-strong)] cursor-pointer"
              >
                {isEn ? "Add to schedule" : "Προσθήκη στο πρόγραμμα"}
              </button>
            </div>
          </form>
        )}

        {/* Schedule Blocks List */}
        <div className="space-y-2.5">
          {blocks.map((blk) => {
            const isNow = isTimeInBlock(nowMinutes, blk.startTime, blk.endTime);
            const isCurrentlyRunning =
              schedulerEnabled && !instantRotation.active && activeBlockId === blk.id;
            const rawGenre = CURATED_GENRES.find((g) => g.tag === blk.genre);
            const gLabel = getLocalizedGenreLabel(blk.genre, lang, rawGenre?.label);
            const rawCountry = FEATURED_COUNTRIES.find((c) => c.code === blk.countryCode);
            const cLabel =
              blk.countryCode === "ALL"
                ? isEn
                  ? "International"
                  : "Διεθνές"
                : getLocalizedCountryName(blk.countryCode, lang, rawCountry?.label);
            const displayTitle = (isEn && DEFAULT_BLOCK_TITLE_EN[blk.id]) || blk.title;

            return (
              <div
                key={blk.id}
                className={`rounded-lg border px-4 py-3.5 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                  isCurrentlyRunning
                    ? "bg-[var(--surface-hover)] border-[var(--stereo)]"
                    : "bg-[var(--surface)] border-[var(--border)]"
                } ${!blk.enabled ? "opacity-55" : ""}`}
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <div className="font-mono text-sm tabular-nums text-[var(--accent)] shrink-0 w-28">
                    {blk.startTime} – {blk.endTime}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-sm text-[var(--ink)] truncate">
                        {displayTitle}
                      </h3>
                      {isNow && (
                        <span className="text-[11px] font-medium text-[var(--stereo)] shrink-0">
                          {isCurrentlyRunning
                            ? isEn
                              ? "· Playing now"
                              : "· Παίζει τώρα"
                            : isEn
                              ? "· Current time"
                              : "· Τρέχουσα ώρα"}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--ink-muted)] truncate">
                      {gLabel} ·{" "}
                      {blk.countryCode !== "ALL" ? `${getCountryFlag(blk.countryCode)} ` : ""}
                      {cLabel}
                      {blk.switchOnTrackEnd || blk.rotateEveryMin === -1
                        ? isEn
                          ? " · Switch on song end"
                          : " · Αλλαγή ανά τραγούδι"
                        : blk.rotateEveryMin > 0
                          ? isEn
                            ? ` · Rotate every ${blk.rotateEveryMin}′`
                            : ` · Εναλλαγή κάθε ${blk.rotateEveryMin}′`
                          : isEn
                            ? " · Single station"
                            : " · Ένας σταθμός"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const isTrack = Boolean(blk.switchOnTrackEnd || blk.rotateEveryMin === -1);
                      onStartInstantRotation({
                        label: displayTitle,
                        genre: blk.genre,
                        countryCode: blk.countryCode,
                        intervalMin: isTrack ? 4 : blk.rotateEveryMin > 0 ? blk.rotateEveryMin : 15,
                        switchMode: isTrack ? "track" : "interval",
                      });
                    }}
                    className="h-8 px-3 rounded-md bg-[var(--canvas-elevated)] border border-[var(--border)] text-xs text-[var(--ink)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                    title={isEn ? "Play this slot now" : "Παίξε αυτή τη ζώνη τώρα"}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    {isEn ? "Now" : "Τώρα"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleBlock(blk.id)}
                    className={`h-8 px-2.5 rounded-md text-xs cursor-pointer ${
                      blk.enabled
                        ? "bg-[var(--accent)]/20 text-[var(--accent-strong)]"
                        : "bg-[var(--surface-sunk)] text-[var(--ink-subtle)]"
                    }`}
                  >
                    {blk.enabled
                      ? isEn
                        ? "Active"
                        : "Ενεργό"
                      : isEn
                        ? "Paused"
                        : "Κλειστό"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBlock(blk.id)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--record)] hover:bg-[var(--canvas-elevated)] cursor-pointer"
                    aria-label={isEn ? `Delete ${displayTitle}` : `Διαγραφή ${displayTitle}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Ready-made One-Click Schedule Templates */}
        <div className="pt-4 border-t border-[var(--border)] space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
              {isEn ? "Ready-Made Daily Programs" : "Έτοιμα Προγράμματα Ημέρας"}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[var(--ink-subtle)]">
              {PROGRAM_TEMPLATES.length} {isEn ? "programs" : "προγράμματα"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PROGRAM_TEMPLATES.map((tpl) => {
              const regions = Array.from(
                new Set(tpl.blocks.map((b) => (b.countryCode === "ALL" ? "Global" : b.countryCode)))
              ).join(" · ");
              const loc = isEn ? PROGRAM_TEMPLATE_EN[tpl.id] : undefined;
              const tplTitle = loc?.title || tpl.title;
              const tplDesc = loc?.description || tpl.description;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onApplyTemplate(tpl.blocks, tplTitle)}
                  className="text-left rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="font-display text-base font-semibold text-[var(--ink)]">
                      {tplTitle}
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)] leading-relaxed">
                      {tplDesc}
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--ink-subtle)]">
                    {tpl.blocks.length} {isEn ? "slots" : "ζώνες"} · {regions}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
