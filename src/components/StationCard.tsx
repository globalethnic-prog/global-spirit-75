import React, { useState } from "react";
import { Heart, Pause, Play, Radio, FolderPlus, Trash2 } from "lucide-react";
import type { FavoriteCategory, Station } from "../types/radio";
import { getCountryFlag, getStationFrequency } from "../data/presets";
import { getLocalizedCategoryName, getLocalizedCountryName, type AppLang } from "../lib/i18n";

interface StationCardProps {
  station: Station;
  isCurrent: boolean;
  isPlaying: boolean;
  isFavorite: boolean;
  favoriteCategoryId?: string;
  categories: FavoriteCategory[];
  onPlay: (station: Station) => void;
  onToggleFavorite: (station: Station, categoryId: string) => void;
  onDeleteCustom?: (stationId: string) => void;
  lang?: AppLang;
}

export const StationCard: React.FC<StationCardProps> = ({
  station,
  isCurrent,
  isPlaying,
  isFavorite,
  favoriteCategoryId,
  categories,
  onPlay,
  onToggleFavorite,
  onDeleteCustom,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const [imgFailed, setImgFailed] = useState(false);
  const [showCatMenu, setShowCatMenu] = useState(false);

  const freq = getStationFrequency(station.id);
  const flag = getCountryFlag(station.countryCode);
  const countryLabel = station.countryCode
    ? getLocalizedCountryName(station.countryCode, lang, station.country)
    : station.country || (isEn ? "International" : "Διεθνές");
  const genreLabel = station.tags[0] || "";
  const showLogo = Boolean(station.favicon) && !imgFailed;

  const activeCategoryObj = favoriteCategoryId
    ? categories.find((c) => c.id === favoriteCategoryId)
    : undefined;
  const activeCategoryName = activeCategoryObj
    ? getLocalizedCategoryName(activeCategoryObj, lang)
    : undefined;

  return (
    <div
      className={`group relative flex items-center gap-3.5 px-3.5 py-3 rounded-lg border transition-colors duration-150 ${
        isCurrent
          ? "bg-[var(--surface-hover)] border-[var(--accent)]"
          : "bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]"
      }`}
    >
      {/* Station Artwork / Play Trigger */}
      <button
        type="button"
        onClick={() => onPlay(station)}
        className="relative w-12 h-12 rounded-md overflow-hidden bg-[var(--surface-sunk)] border border-[var(--border)] shrink-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
        aria-label={
          isCurrent && isPlaying
            ? `${isEn ? "Pause" : "Παύση"} ${station.name}`
            : `${isEn ? "Listen to" : "Ακρόαση"} ${station.name}`
        }
      >
        {showLogo ? (
          <img
            src={station.favicon}
            alt={station.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-opacity duration-150 ${
              isCurrent ? "opacity-45" : "group-hover:opacity-45"
            }`}
          />
        ) : (
          <Radio className="w-5 h-5 text-[var(--ink-subtle)]" />
        )}

        <span
          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-150 ${
            isCurrent
              ? "opacity-100 bg-black/35 text-[var(--accent-strong)]"
              : "opacity-0 group-hover:opacity-100 bg-black/45 text-white"
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </span>
      </button>

      {/* Station Info (clean zero-pill metadata line) */}
      <button
        type="button"
        onClick={() => onPlay(station)}
        className="flex-1 min-w-0 text-left focus-visible:outline-none cursor-pointer"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h3
            className={`text-sm font-semibold truncate ${
              isCurrent ? "text-[var(--accent-strong)]" : "text-[var(--ink)]"
            }`}
          >
            {station.name}
          </h3>
          <span className="font-mono text-xs tabular-nums text-[var(--ink-subtle)] shrink-0">
            {freq}
          </span>
        </div>

        <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ink-muted)] truncate">
          <span>
            {flag ? `${flag} ` : ""}
            {countryLabel}
          </span>
          {station.state && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{station.state}</span>
            </>
          )}
          {genreLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="capitalize truncate">{genreLabel}</span>
            </>
          )}
          {station.bitrate > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[var(--ink-subtle)]">
                {station.bitrate}k
              </span>
            </>
          )}
        </div>

        {activeCategoryName && (
          <div className="mt-0.5 text-[11px] text-[var(--accent)] truncate">
            {isEn ? "Folder" : "Φάκελος"}: {activeCategoryName}
          </div>
        )}
      </button>

      {/* Actions: Favorite with Category Picker + Optional Custom Delete */}
      <div className="flex items-center gap-1 shrink-0 relative">
        {station.isCustom && onDeleteCustom && (
          <button
            type="button"
            onClick={() => onDeleteCustom(station.id)}
            className="w-9 h-9 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--record)] hover:bg-[var(--canvas-elevated)] transition-colors cursor-pointer"
            title={isEn ? "Delete custom station" : "Διαγραφή προσαρμοσμένου σταθμού"}
            aria-label={`${isEn ? "Delete" : "Διαγραφή"} ${station.name}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (isFavorite) {
              setShowCatMenu((prev) => !prev);
            } else {
              onToggleFavorite(station, categories[0]?.id || "general");
            }
          }}
          className={`w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
            isFavorite
              ? "text-[var(--needle)] bg-[var(--canvas-elevated)] hover:opacity-85"
              : "text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:bg-[var(--canvas-elevated)]"
          }`}
          title={
            isFavorite
              ? isEn
                ? "Change folder or remove"
                : "Αλλαγή φακέλου ή αφαίρεση"
              : isEn
              ? "Add to favorites"
              : "Προσθήκη στα αγαπημένα"
          }
          aria-label={
            isFavorite
              ? isEn
                ? "Manage favorite"
                : "Διαχείριση αγαπημένου"
              : isEn
              ? "Add to favorites"
              : "Προσθήκη στα αγαπημένα"
          }
        >
          <Heart className={`w-4 h-4 ${isFavorite ? "fill-current" : ""}`} />
        </button>

        {!isFavorite && (
          <button
            type="button"
            onClick={() => setShowCatMenu((prev) => !prev)}
            className="w-9 h-9 rounded-md hidden sm:flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:bg-[var(--canvas-elevated)] transition-colors cursor-pointer"
            title={isEn ? "Save to specific folder" : "Αποθήκευση σε συγκεκριμένο φάκελο"}
            aria-label={isEn ? "Choose favorites folder" : "Επιλογή φακέλου αγαπημένων"}
          >
            <FolderPlus className="w-4 h-4" />
          </button>
        )}

        {showCatMenu && (
          <div
            className="absolute right-0 top-11 z-40 w-52 rounded-lg bg-[var(--canvas-elevated)] border border-[var(--border-strong)] shadow-xl p-1.5"
            onMouseLeave={() => setShowCatMenu(false)}
          >
            <div className="px-2 py-1 text-[11px] text-[var(--ink-subtle)]">
              {isEn ? "Save to folder" : "Αποθήκευση σε φάκελο"}
            </div>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onToggleFavorite(station, cat.id);
                  setShowCatMenu(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer flex items-center justify-between ${
                  isFavorite && favoriteCategoryId === cat.id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                    : "text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <span className="truncate">{getLocalizedCategoryName(cat, lang)}</span>
                {isFavorite && favoriteCategoryId === cat.id && (
                  <span className="text-[10px]">✓</span>
                )}
              </button>
            ))}
            {isFavorite && (
              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(station, favoriteCategoryId || "general");
                  setShowCatMenu(false);
                }}
                className="w-full text-left px-2.5 py-1.5 mt-1 border-t border-[var(--border)] rounded text-xs text-[var(--record)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                {isEn ? "Remove from favorites" : "Αφαίρεση από αγαπημένα"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
