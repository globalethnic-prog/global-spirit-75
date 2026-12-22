export type SkinId = "walnut" | "studio" | "mint" | "burgundy" | "olive" | "copper" | "sunburst";

export type RadioBand = "FM" | "MW" | "SW" | "LW" | "DAB";

export type ActiveTab =
  | "discover"
  | "ai"
  | "program"
  | "genres"
  | "favorites"
  | "recordings";

export interface Station {
  id: string;
  name: string;
  url: string;
  urlResolved: string;
  homepage: string;
  favicon: string;
  tags: string[];
  country: string;
  countryCode: string;
  state: string;
  language: string;
  codec: string;
  bitrate: number;
  votes: number;
  clickCount: number;
  hls: boolean;
  isCustom?: boolean;
}

export interface CountryOption {
  name: string;
  code: string;
  stationCount: number;
}

export interface GenreOption {
  name: string;
  stationCount: number;
}

export interface FavoriteCategory {
  id: string;
  name: string;
}

export interface SavedFavorite {
  station: Station;
  categoryId: string;
  savedAt: number;
}

export interface RecordingEntry {
  id: string;
  stationName: string;
  stationCountry: string;
  trackTitle: string;
  createdAt: number;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  blob?: Blob;
}

export interface AiSearchPlan {
  countryCode?: string;
  tag?: string;
  state?: string;
  language?: string;
  summaryGreek: string;
  suggestedQueryLabel: string;
  autoPlay?: boolean;
  startProgram?: boolean;
  intervalMin?: number;
  switchMode?: "interval" | "track";
}

export interface AiSearchResult {
  query: string;
  plan: AiSearchPlan;
  stations: Station[];
}

export interface SavedAiSearch {
  id: string;
  query: string;
  label: string;
  plan: AiSearchPlan;
  stations: Station[];
  savedAt: number;
}

export interface EqPreset {
  id: string;
  label: string;
  gains: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 12kHz
}

export interface NowPlayingInfo {
  title: string | null;
  stationName: string | null;
  bitrate: string | null;
  genre: string | null;
  ageSec?: number | null;
  freshStart?: boolean;
}

export interface ProgramBlock {
  id: string;
  title: string;
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  genre: string; // tag e.g. "jazz", "greek", "ambient"
  countryCode: string; // "ALL" or ISO-2 e.g. "GR"
  rotateEveryMin: number; // 0 = stay on one station, -1 = switch when song ends, else rotate every N mins
  switchOnTrackEnd?: boolean;
  enabled: boolean;
  customStationIds?: string[]; // optional explicit favorites/stations pool
}

export interface InstantRotationConfig {
  active: boolean;
  label: string;
  genre: string;
  countryCode: string;
  intervalMin: number;
  switchMode?: "interval" | "track";
  poolStationIds?: string[]; // optional specific pool (e.g. from a favorite folder)
}

