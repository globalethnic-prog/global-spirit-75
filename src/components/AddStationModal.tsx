import React, { useState } from "react";
import { X, Plus } from "lucide-react";
import type { FavoriteCategory, Station } from "../types/radio";
import { getLocalizedCategoryName, type AppLang } from "../lib/i18n";

interface AddStationModalProps {
  categories: FavoriteCategory[];
  onClose: () => void;
  onAdd: (station: Station, categoryId: string) => void;
  lang?: AppLang;
}

export const AddStationModal: React.FC<AddStationModalProps> = ({
  categories,
  onClose,
  onAdd,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [genre, setGenre] = useState("");
  const [country, setCountry] = useState(isEn ? "" : "Ελλάδα");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "general");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanUrl = url.trim();

    if (!cleanName) {
      setError(isEn ? "Please enter a station name." : "Δώσε ένα όνομα για τον σταθμό.");
      return;
    }
    if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
      setError(
        isEn
          ? "Stream URL must start with http:// or https://"
          : "Η διεύθυνση ροής πρέπει να ξεκινά με http:// ή https://"
      );
      return;
    }

    const newStation: Station = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      url: cleanUrl,
      urlResolved: cleanUrl,
      homepage: "",
      favicon: "",
      tags: genre
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      country: country.trim() || "Ελλάδα",
      countryCode: country.trim().toLowerCase().includes("ελλ") ? "GR" : "",
      state: "",
      language: "greek",
      codec: "STREAM",
      bitrate: 128,
      votes: 0,
      clickCount: 0,
      hls: cleanUrl.toLowerCase().includes(".m3u8"),
      isCustom: true,
    };

    onAdd(newStation, categoryId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-station-title"
    >
      <div className="w-full max-w-md rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border-strong)] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 id="add-station-title" className="font-display text-xl font-semibold text-[var(--ink)]">
            {isEn ? "Add Custom Station" : "Προσθήκη Προσαρμοσμένου Σταθμού"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
            aria-label={isEn ? "Close" : "Κλείσιμο"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--ink-muted)] mb-1">
              {isEn ? "Station name" : "Όνομα σταθμού"}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? "e.g. Local FM Radio" : "π.χ. Τοπικό FM Πάτρας"}
              className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--ink-muted)] mb-1">
              {isEn ? "Stream URL (MP3 / AAC / Icecast)" : "URL ροής (MP3 / AAC / Icecast)"}
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://stream.example.com/live.mp3"
              className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "Genre" : "Είδος"}
              </label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder={isEn ? "e.g. jazz, rock" : "π.χ. jazz, rock"}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--ink-muted)] mb-1">
                {isEn ? "Country" : "Χώρα"}
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder={isEn ? "e.g. Greece, UK" : "Ελλάδα"}
                className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--ink-muted)] mb-1">
              {isEn ? "Favorites folder" : "Φάκελος αγαπημένων"}
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getLocalizedCategoryName(cat, lang)}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs text-[var(--record)]">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              {isEn ? "Cancel" : "Ακύρωση"}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-strong)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isEn ? "Save" : "Αποθήκευση"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
