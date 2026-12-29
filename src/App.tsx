import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FolderPlus,
  Globe,
  Heart,
  History,
  Mic,
  Music,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import type {
  ActiveTab,
  AiSearchResult,
  CountryOption,
  FavoriteCategory,
  InstantRotationConfig,
  NowPlayingInfo,
  ProgramBlock,
  RadioBand,
  RecordingEntry,
  SavedAiSearch,
  SavedFavorite,
  SkinId,
  Station,
} from "./types/radio";
import {
  BAND_SPECS,
  COUNTRY_NAME_GR,
  CURATED_GENRES,
  DEFAULT_FAVORITE_CATEGORIES,
  DEFAULT_PROGRAM_BLOCKS,
  EQ_PRESETS,
  FEATURED_COUNTRIES,
  HERO_BANNER_IMAGE,
  VINYL_COVER_IMAGE,
  formatDuration,
  getCountryFlag,
  isTimeInBlock,
} from "./data/presets";
import { RadioAudioEngine, pickSupportedAudioMimeType } from "./lib/audioEngine";
import {
  deleteRecording,
  loadAllRecordings,
  renameRecording,
  saveRecording,
  triggerRecordingDownload,
} from "./lib/recordingsDb";
import { ReceiverDeck } from "./components/ReceiverDeck";
import { SubtitleTickerBar } from "./components/SubtitleTickerBar";
import { MiniPlayerBar } from "./components/MiniPlayerBar";
import { StationCard } from "./components/StationCard";
import { AiRadioConcierge } from "./components/AiRadioConcierge";
import { RecordingsArchive } from "./components/RecordingsArchive";
import { AddStationModal } from "./components/AddStationModal";
import { ProgramScheduler } from "./components/ProgramScheduler";
import { VoiceCommandPanel } from "./components/VoiceCommandPanel";
import { GenreFilterStrip } from "./components/GenreFilterStrip";
import { VisitorCounterBar } from "./components/VisitorCounterBar";
import { useVoiceRecognition } from "./lib/useVoiceRecognition";
import { parseVoiceCommand, type VoiceLang } from "./lib/voiceCommands";
import {
  BAND_EN,
  DEFAULT_BLOCK_TITLE_EN,
  GENRE_DESC_EN,
  GENRE_LABEL_EN,
  REGION_EN,
  UI_LANG_STORAGE_KEY,
  UI_STRINGS,
  detectPreferredLanguage,
  getBrowserLanguages,
  getLocalizedCategoryName,
  getLocalizedCountryName,
  type AppLang,
} from "./lib/i18n";
import {
  DEFAULT_NO_META_FALLBACK_SEC,
  NO_META_GRACE_MS,
  createTrackDetectorState,
  evaluateTrackChange,
  isMeaningfulTrackTitle,
  isPreloadCandidateValid,
  pickProbeUrls,
  type ProbeCandidateResult,
  type TrackDetectorState,
} from "./lib/trackSwitch";
import {
  ALLOWED_SUBTITLE_LANG_CODES,
  buildSubtitleDisplayText,
} from "./lib/subtitleLanguages";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  // Appearance / Retro Skin & Radio Band
  const [skin, setSkin] = useState<SkinId>(() => readStorage<SkinId>("kyma78_skin", "walnut"));
  const [band, setBand] = useState<RadioBand>(() => readStorage<RadioBand>("kyma78_band", "FM"));
  const [activeTab, setActiveTab] = useState<ActiveTab>("discover");

  // Station Catalog State
  const [stations, setStations] = useState<Station[]>([]);
  const [isLoadingStations, setIsLoadingStations] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [liveGenres, setLiveGenres] = useState<Array<{ name: string; stationCount: number }>>([]);
  const [isRefreshingCatalog, setIsRefreshingCatalog] = useState(false);
  const [lastCatalogSyncTs, setLastCatalogSyncTs] = useState<number | null>(null);

  // Active Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<string>("GR");
  const [selectedGenre, setSelectedGenre] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<
    "votes" | "clicktrend" | "clickcount" | "changetimestamp" | "bitrate" | "name"
  >("votes");
  const [browseSubTab, setBrowseSubTab] = useState<"genres" | "countries">("genres");

  // Player Queue & Playback State
  const [currentStation, setCurrentStation] = useState<Station | null>(() =>
    readStorage<Station | null>("kyma78_last_station", null)
  );
  const [playQueue, setPlayQueue] = useState<Station[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isDirectFallback, setIsDirectFallback] = useState(false);
  const [nowPlayingTitle, setNowPlayingTitle] = useState<string | null>(null);
  const [isDeckOutOfView, setIsDeckOutOfView] = useState(false);
  const [isReceiverDocked, setIsReceiverDocked] = useState(false);
  const [miniPlayerDismissed, setMiniPlayerDismissed] = useState(false);
  const [isPipOpen, setIsPipOpen] = useState(false);
  // Retro VFD AI Subtitle Translator Bar
  const [subtitleLang, setSubtitleLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("gs75_subtitle_lang");
      if (saved && ALLOWED_SUBTITLE_LANG_CODES.has(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return "el";
  });
  const [subtitleLangManual, setSubtitleLangManual] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("gs75_subtitle_lang");
      return Boolean(saved && ALLOWED_SUBTITLE_LANG_CODES.has(saved));
    } catch {
      return false;
    }
  });
  const [translatedTrackTitle, setTranslatedTrackTitle] = useState<string | null>(null);
  const [isTranslatingTitle, setIsTranslatingTitle] = useState(false);
  const [liveSubtitlesEnabled, setLiveSubtitlesEnabled] = useState(false);
  const [liveSpeechSubtitle, setLiveSpeechSubtitle] = useState<string | null>(null);
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);
  const liveSubClearTimerRef = useRef<number | null>(null);
  const liveSubAbortRef = useRef<boolean>(false);
  const userPausedRef = useRef(true);
  const receiverWrapperRef = useRef<HTMLDivElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const canUsePip =
    typeof window !== "undefined" && "documentPictureInPicture" in window;

  // Audio Controls & EQ
  const [volume, setVolume] = useState<number>(() => readStorage<number>("kyma78_volume", 0.8));
  const [muted, setMuted] = useState(false);
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>(() =>
    readStorage<[number, number, number, number, number]>("kyma78_eq_gains", [0, 0, 0, 0, 0])
  );
  const [activeEqPresetId, setActiveEqPresetId] = useState<string>(() =>
    readStorage<string>("kyma78_eq_preset", "flat")
  );
  const [levels, setLevels] = useState<{ left: number; right: number; bars: number[] }>({
    left: 0,
    right: 0,
    bars: new Array(16).fill(0),
  });

  // Sleep Timer
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordings, setRecordings] = useState<RecordingEntry[]>([]);
  const [lastSavedRecording, setLastSavedRecording] = useState<RecordingEntry | null>(null);

  // Categorized Favorites & History
  const [categories, setCategories] = useState<FavoriteCategory[]>(() =>
    readStorage<FavoriteCategory[]>("kyma78_categories", DEFAULT_FAVORITE_CATEGORIES)
  );
  const [favorites, setFavorites] = useState<Record<string, SavedFavorite>>(() =>
    readStorage<Record<string, SavedFavorite>>("kyma78_favorites", {})
  );
  const [customStations, setCustomStations] = useState<Station[]>(() =>
    readStorage<Station[]>("kyma78_custom_stations", [])
  );
  const [recentlyPlayed, setRecentlyPlayed] = useState<Station[]>(() =>
    readStorage<Station[]>("kyma78_recent", [])
  );
  const [selectedFavCategory, setSelectedFavCategory] = useState<string>("all");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showAddStationModal, setShowAddStationModal] = useState(false);

  // AI Radio Concierge
  const [aiResult, setAiResult] = useState<AiSearchResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savedAiSearches, setSavedAiSearches] = useState<SavedAiSearch[]>(() =>
    readStorage<SavedAiSearch[]>("kyma78_saved_ai_searches", [])
  );

  // Program Scheduler & Auto-DJ Rotation
  const [programBlocks, setProgramBlocks] = useState<ProgramBlock[]>(() => {
    const stored = readStorage<ProgramBlock[]>("kyma78_program_blocks", DEFAULT_PROGRAM_BLOCKS);
    let alreadyMigrated = false;
    try {
      alreadyMigrated = localStorage.getItem("kyma78_track_switch_v1") === "1";
    } catch {
      // ignore storage errors
    }
    if (!alreadyMigrated) {
      try {
        localStorage.setItem("kyma78_track_switch_v1", "1");
      } catch {
        // ignore storage errors
      }
      return stored.map((blk) =>
        blk.switchOnTrackEnd === undefined
          ? { ...blk, rotateEveryMin: -1, switchOnTrackEnd: true }
          : blk
      );
    }
    return stored;
  });
  const [schedulerEnabled, setSchedulerEnabled] = useState<boolean>(() =>
    readStorage<boolean>("kyma78_scheduler_enabled", false)
  );
  const [perSongEnabled, setPerSongEnabled] = useState<boolean>(() =>
    readStorage<boolean>("gs75_per_song_enabled", false)
  );
  const [instantRotation, setInstantRotation] = useState<InstantRotationConfig>({
    active: false,
    label: "",
    genre: "jazz",
    countryCode: "ALL",
    intervalMin: 4,
    switchMode: "track",
  });
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [nextSwitchSeconds, setNextSwitchSeconds] = useState<number | null>(null);
  const [trackSwitchStatus, setTrackSwitchStatus] = useState<
    "listening" | "tracking" | "probing" | "fallback" | null
  >(null);
  const rotationPoolRef = useRef<Station[]>([]);
  const rotationPoolKeyRef = useRef<string>("");
  const rotationIndexRef = useRef<number>(0);
  const recentSwitchedIdsRef = useRef<string[]>([]);
  const isProbingNextRef = useRef<boolean>(false);
  const preloadInFlightRef = useRef<boolean>(false);
  const preloadedNextRef = useRef<{
    station: Station;
    title: string | null;
    freshStart: boolean;
    probedAt: number;
    poolKey: string;
  } | null>(null);
  const djCutTimerRef = useRef<number | null>(null);
  const playSessionRef = useRef<number>(0);
  const switchingStationRef = useRef<boolean>(false);
  const switchClearTimerRef = useRef<number | null>(null);
  const autoSkipCountRef = useRef<number>(0);
  const autoDjActiveRef = useRef<boolean>(false);
  autoDjActiveRef.current = Boolean(
    instantRotation.active || (schedulerEnabled && activeBlockId)
  );
  const trackDetectorRef = useRef<TrackDetectorState>(
    createTrackDetectorState("", 0)
  );

  // Notice Banner
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Bilingual UI Language (Auto-detected from country/browser, manually overridable)
  const hasManualLangRef = useRef<boolean>((() => {
    try {
      const saved = localStorage.getItem(UI_LANG_STORAGE_KEY);
      return saved === "el" || saved === "en";
    } catch {
      return false;
    }
  })());
  const autoLangAppliedRef = useRef(false);
  const [uiLang, setUiLang] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(UI_LANG_STORAGE_KEY);
      if (saved === "el" || saved === "en") return saved;
    } catch {
      // ignore storage errors
    }
    return detectPreferredLanguage(null, getBrowserLanguages());
  });
  const t = UI_STRINGS[uiLang];
  const uiLangRef = useRef<AppLang>(uiLang);
  uiLangRef.current = uiLang;

  // Bilingual Voice Control (EL / EN)
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(() => {
    try {
      const raw = localStorage.getItem("kyma78_voice_lang");
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed === "en-US" || parsed === "el-GR") return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return uiLang === "en" ? "en-US" : "el-GR";
  });
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const wasPlayingBeforeVoiceRef = useRef(false);

  // Audio & Recorder Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const engineRef = useRef<RadioAudioEngine | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartMetaRef = useRef<{
    stationName: string;
    stationCountry: string;
    trackTitle: string;
    startedAt: number;
    mimeType: string;
  } | null>(null);
  const rafRef = useRef<number | null>(null);
  const triedDirectRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Apply retro skin attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-skin", skin);
    localStorage.setItem("kyma78_skin", JSON.stringify(skin));
  }, [skin]);

  useEffect(() => {
    localStorage.setItem("kyma78_band", JSON.stringify(band));
  }, [band]);

  useEffect(() => {
    localStorage.setItem("kyma78_voice_lang", JSON.stringify(voiceLang));
  }, [voiceLang]);

  useEffect(() => {
    document.documentElement.lang = uiLang;
    document.title = t.pageTitle;
  }, [uiLang, t.pageTitle]);

  const handleSetUiLang = useCallback(
    (nextLang: AppLang, manual = true) => {
      setUiLang(nextLang);
      setVoiceLang(nextLang === "en" ? "en-US" : "el-GR");
      if (manual) {
        hasManualLangRef.current = true;
        try {
          localStorage.setItem(UI_LANG_STORAGE_KEY, nextLang);
        } catch {
          // ignore
        }
        showToast(UI_STRINGS[nextLang].langSwitchedToast);
      }
    },
    [showToast]
  );

  const handleCountryDetected = useCallback(
    (countryCode: string) => {
      if (hasManualLangRef.current || autoLangAppliedRef.current) return;
      if (!countryCode || countryCode === "XX") return;
      autoLangAppliedRef.current = true;
      const detected = detectPreferredLanguage(countryCode, getBrowserLanguages());
      setVoiceLang(detected === "en" ? "en-US" : "el-GR");
      if (detected !== uiLang) {
        handleSetUiLang(detected, false);
      }
    },
    [uiLang, handleSetUiLang]
  );

  const handleShareApp = useCallback(async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}`;
    const shareData = {
      title: "Global Spirit 75 — Retro Online Radio",
      text:
        uiLang === "en"
          ? "Listen live to radio stations from around the world on Global Spirit 75!"
          : "Άκουσε ζωντανά ραδιοφωνικούς σταθμούς από όλο τον κόσμο στο Global Spirit 75!",
      url: shareUrl,
    };
    try {
      if (typeof navigator.share === "function") {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // user cancelled or unsupported in iframe — fall back to clipboard
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(UI_STRINGS[uiLang].shareCopied);
    } catch {
      showToast(shareUrl);
    }
  }, [uiLang, showToast]);

  useEffect(() => {
    localStorage.setItem("kyma78_program_blocks", JSON.stringify(programBlocks));
  }, [programBlocks]);

  useEffect(() => {
    try {
      localStorage.setItem("kyma78_saved_ai_searches", JSON.stringify(savedAiSearches));
    } catch {
      // ignore storage quota errors
    }
  }, [savedAiSearches]);

  useEffect(() => {
    localStorage.setItem("kyma78_scheduler_enabled", JSON.stringify(schedulerEnabled));
  }, [schedulerEnabled]);

  // Persist user data
  useEffect(() => {
    localStorage.setItem("kyma78_categories", JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem("kyma78_favorites", JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem("kyma78_custom_stations", JSON.stringify(customStations));
  }, [customStations]);

  useEffect(() => {
    localStorage.setItem("kyma78_recent", JSON.stringify(recentlyPlayed));
  }, [recentlyPlayed]);

  useEffect(() => {
    localStorage.setItem("kyma78_volume", JSON.stringify(volume));
  }, [volume]);

  useEffect(() => {
    localStorage.setItem("kyma78_eq_gains", JSON.stringify(eqGains));
    localStorage.setItem("kyma78_eq_preset", JSON.stringify(activeEqPresetId));
  }, [eqGains, activeEqPresetId]);

  useEffect(() => {
    if (currentStation) {
      localStorage.setItem("kyma78_last_station", JSON.stringify(currentStation));
    }
  }, [currentStation]);

  // Load saved recordings from IndexedDB on boot
  useEffect(() => {
    void loadAllRecordings().then(setRecordings);
  }, []);

  const lastCatalogSync = useMemo(() => {
    if (!lastCatalogSyncTs) return "";
    try {
      return new Intl.DateTimeFormat(uiLang === "en" ? "en-GB" : "el-GR", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(lastCatalogSyncTs));
    } catch {
      return "";
    }
  }, [lastCatalogSyncTs, uiLang]);

  const loadCountries = useCallback(async (fresh = false) => {
    try {
      const r = await fetch(`/api/countries${fresh ? "?fresh=1" : ""}`);
      const data = (await r.json()) as { countries?: CountryOption[]; updatedAt?: number };
      if (Array.isArray(data.countries)) setCountries(data.countries);
    } catch {
      // non-fatal, featured countries still available
    }
  }, []);

  const loadLiveGenres = useCallback(async (fresh = false) => {
    try {
      const r = await fetch(`/api/genres${fresh ? "?fresh=1" : ""}`);
      const data = (await r.json()) as {
        genres?: Array<{ name: string; stationCount: number }>;
        updatedAt?: number;
      };
      if (Array.isArray(data.genres)) setLiveGenres(data.genres);
    } catch {
      // non-fatal, curated genres still available
    }
  }, []);

  // Load countries & live catalog tags once on boot
  useEffect(() => {
    void loadCountries(false);
    void loadLiveGenres(false);
  }, [loadCountries, loadLiveGenres]);

  // Fetch stations whenever filters change
  const loadStations = useCallback(
    async (fresh = false) => {
      setIsLoadingStations(true);
      setCatalogError(null);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        if (selectedCountry && selectedCountry !== "ALL") params.set("countryCode", selectedCountry);
        if (selectedGenre && selectedGenre !== "all") params.set("tag", selectedGenre);
        params.set("order", sortOrder);
        params.set("limit", "48");
        if (fresh) params.set("fresh", "1");

        const res = await fetch(`/api/stations?${params.toString()}`);
        if (!res.ok) {
          throw new Error(
            uiLangRef.current === "en" ? "Failed to load stations." : "Αποτυχία φόρτωσης σταθμών."
          );
        }
        const data = (await res.json()) as { stations?: Station[]; updatedAt?: number };
        const fetched = data.stations || [];
        setStations(fetched);
        setLastCatalogSyncTs(data.updatedAt || Date.now());
        if (!currentStation && fetched.length > 0) {
          setCurrentStation(fetched[0]);
        }
        if (playQueue.length === 0 && fetched.length > 0) {
          setPlayQueue(fetched);
        }
      } catch {
        setCatalogError(
          uiLangRef.current === "en"
            ? "Could not load station directory. Please try again."
            : "Αδυναμία φόρτωσης καταλόγου σταθμών. Δοκίμασε ξανά."
        );
      } finally {
        setIsLoadingStations(false);
      }
    },
    [searchQuery, selectedCountry, selectedGenre, sortOrder]
  );

  const handleRefreshCatalog = useCallback(async () => {
    if (isRefreshingCatalog) return;
    setIsRefreshingCatalog(true);
    try {
      await Promise.all([loadStations(true), loadLiveGenres(true), loadCountries(true)]);
      showToast(UI_STRINGS[uiLangRef.current].catalogRefreshedToast);
    } finally {
      setIsRefreshingCatalog(false);
    }
  }, [isRefreshingCatalog, loadStations, loadLiveGenres, loadCountries, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadStations(false);
    }, searchQuery ? 320 : 0);
    return () => window.clearTimeout(timer);
  }, [loadStations, searchQuery]);

  // Animate twin analog VU meters & spectrum from REAL audio engine
  useEffect(() => {
    if (!isPlaying) {
      setLevels({ left: 0, right: 0, bars: new Array(16).fill(0) });
      return;
    }

    let phase = 0;
    const tick = () => {
      if (engineRef.current && !isDirectFallback) {
        const real = engineRef.current.getLevels();
        const hasSignal = real.left > 0.005 || real.right > 0.005;
        if (hasSignal) {
          setLevels(real);
        } else {
          // Gentle minimal idle flicker only while buffering
          phase += 0.08;
          setLevels({
            left: isBuffering ? 0.08 + Math.abs(Math.sin(phase)) * 0.08 : 0.02,
            right: isBuffering ? 0.07 + Math.abs(Math.cos(phase)) * 0.08 : 0.02,
            bars: new Array(16).fill(isBuffering ? 0.08 : 0.03),
          });
        }
      } else {
        // Direct fallback mode bypasses Web Audio CORS; keep needle gently alive
        phase += 0.09;
        setLevels({
          left: 0.35 + Math.abs(Math.sin(phase * 1.3)) * 0.32,
          right: 0.32 + Math.abs(Math.cos(phase * 1.1)) * 0.34,
          bars: Array.from({ length: 16 }, (_, i) => 0.18 + Math.abs(Math.sin(phase + i * 0.45)) * 0.45),
        });
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, isDirectFallback, isBuffering]);

  // Compute whether current Auto-DJ program uses smart "switch when song ends" mode
  const activeScheduleBlock = useMemo(() => {
    if (!schedulerEnabled || instantRotation.active || !activeBlockId) return null;
    return programBlocks.find((b) => b.id === activeBlockId && b.enabled) || null;
  }, [schedulerEnabled, instantRotation.active, activeBlockId, programBlocks]);

  const isTrackSwitchActive = Boolean(
    perSongEnabled ||
      (instantRotation.active && instantRotation.switchMode === "track") ||
      (activeScheduleBlock &&
        (activeScheduleBlock.switchOnTrackEnd || activeScheduleBlock.rotateEveryMin === -1))
  );

  // Reset track detector whenever station changes (unless pre-seeded by probe)
  useEffect(() => {
    if (!currentStation) return;
    if (trackDetectorRef.current.stationId !== currentStation.id) {
      trackDetectorRef.current = createTrackDetectorState(
        currentStation.id,
        Date.now(),
        nowPlayingTitle,
        currentStation.name
      );
      if (isTrackSwitchActive) {
        setTrackSwitchStatus(
          trackDetectorRef.current.baselineNorm ? "tracking" : "listening"
        );
      }
    }
  }, [currentStation?.id]);

  // Helper ref to avoid circular dependency with fetchAndPlayFromRotation inside polling effect
  const triggerSongEndAdvanceRef = useRef<((forceAnyMode?: boolean) => void) | null>(null);

  // Real-time SSE ICY track watcher (instant millisecond detection ahead of audio buffer!)
  // + fallback polling when SSE isn't active or when not in track-switch mode.
  useEffect(() => {
    if (!currentStation || !isPlaying) return;

    let cancelled = false;
    let sseActive = false;
    let sseGotTrack = false;
    let es: EventSource | null = null;
    let fallbackInterval: number | null = null;
    let initialSnapshotTimer: number | null = null;

    const handleIncomingTrackTitle = (rawTitle: string | null | undefined) => {
      if (cancelled) return;

      if (isTrackSwitchActive && !isProbingNextRef.current && djCutTimerRef.current === null) {
        const check = evaluateTrackChange(
          trackDetectorRef.current,
          currentStation.id,
          rawTitle,
          Date.now(),
          currentStation.name
        );
        trackDetectorRef.current = check.nextState;

        if (check.shouldSwitch) {
          // Do NOT flash the outgoing station's new song title or waste an AI translation on it!
          setTrackSwitchStatus("probing");
          engineRef.current?.fadeOutForSwitch(120);
          showToast(
            uiLangRef.current === "en"
              ? "DJ Cut — switching to next station..."
              : "Αλλαγή DJ — μετάβαση στον επόμενο σταθμό..."
          );
          djCutTimerRef.current = window.setTimeout(() => {
            djCutTimerRef.current = null;
            if (!cancelled) {
              triggerSongEndAdvanceRef.current?.();
            }
          }, 120);
          return;
        }

        if (check.nextState.baselineNorm) {
          setTrackSwitchStatus("tracking");
          setNextSwitchSeconds(null);
        } else if (Date.now() - check.nextState.stationStartedAt >= NO_META_GRACE_MS) {
          setTrackSwitchStatus("fallback");
          setNextSwitchSeconds((prev) =>
            prev === null ? DEFAULT_NO_META_FALLBACK_SEC : prev
          );
        } else {
          setTrackSwitchStatus("listening");
        }
      }

      if (rawTitle) {
        setNowPlayingTitle(rawTitle);
      }
    };

    const fetchNowPlayingOnce = async () => {
      if (cancelled) return;
      try {
        const freshParam = isTrackSwitchActive ? "&fresh=1" : "";
        const res = await fetch(
          `/api/now-playing?url=${encodeURIComponent(currentStation.urlResolved)}${freshParam}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as NowPlayingInfo;
        if (!sseGotTrack) {
          handleIncomingTrackTitle(data.title);
        }
      } catch {
        // keep last known title
      }
    };

    const startPolling = (ms: number) => {
      if (fallbackInterval !== null || cancelled) return;
      void fetchNowPlayingOnce();
      fallbackInterval = window.setInterval(fetchNowPlayingOnce, ms);
    };

    if (isTrackSwitchActive && typeof EventSource !== "undefined") {
      try {
        const url = `/api/track-watch?url=${encodeURIComponent(
          currentStation.urlResolved
        )}&name=${encodeURIComponent(currentStation.name)}`;
        es = new EventSource(url);
        es.addEventListener("ready", () => {
          sseActive = true;
        });
        es.addEventListener("track", (ev) => {
          try {
            const payload = JSON.parse((ev as MessageEvent).data) as { title?: string | null };
            if (payload.title) {
              sseGotTrack = true;
              if (initialSnapshotTimer !== null) {
                window.clearTimeout(initialSnapshotTimer);
                initialSnapshotTimer = null;
              }
            }
            handleIncomingTrackTitle(payload.title || null);
          } catch {
            // ignore malformed event
          }
        });
        es.addEventListener("unsupported", () => {
          es?.close();
          es = null;
          sseActive = false;
          if (isTrackSwitchActive && !cancelled) {
            setTrackSwitchStatus("fallback");
            setNextSwitchSeconds((prev) =>
              prev === null ? DEFAULT_NO_META_FALLBACK_SEC : prev
            );
          }
        });
        es.onerror = () => {
          if (!sseActive) {
            es?.close();
            es = null;
            startPolling(4000);
          }
        };
        // Only run one-shot snapshot if SSE hasn't delivered a title within 1.8s
        initialSnapshotTimer = window.setTimeout(() => {
          initialSnapshotTimer = null;
          if (!sseGotTrack) void fetchNowPlayingOnce();
        }, 1800);
        // Safety backup poll every 18s in case upstream drops silently
        fallbackInterval = window.setInterval(() => {
          if (!sseActive) void fetchNowPlayingOnce();
        }, 18_000);
      } catch {
        startPolling(4000);
      }
    } else {
      startPolling(isTrackSwitchActive ? 4000 : 18_000);
    }

    return () => {
      cancelled = true;
      if (initialSnapshotTimer !== null) {
        window.clearTimeout(initialSnapshotTimer);
      }
      if (es) {
        es.close();
        es = null;
      }
      if (fallbackInterval !== null) {
        window.clearInterval(fallbackInterval);
      }
      if (djCutTimerRef.current !== null) {
        window.clearTimeout(djCutTimerRef.current);
        djCutTimerRef.current = null;
      }
    };
  }, [currentStation, isPlaying, isTrackSwitchActive, showToast]);

  // Keep default subtitle language aligned with UI language until manually picked
  useEffect(() => {
    if (!subtitleLangManual) {
      setSubtitleLang(uiLang);
    }
  }, [uiLang, subtitleLangManual]);

  const handleChangeSubtitleLang = useCallback((code: string) => {
    if (!ALLOWED_SUBTITLE_LANG_CODES.has(code)) return;
    setSubtitleLang(code);
    setSubtitleLangManual(true);
    setLiveSpeechSubtitle(null);
    try {
      localStorage.setItem("gs75_subtitle_lang", code);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auto-translate meaningful live track titles (debounced 450ms to avoid wasting quota on rapid switches)
  useEffect(() => {
    const rawTitle = nowPlayingTitle?.trim() || "";
    if (!rawTitle || !isMeaningfulTrackTitle(rawTitle, currentStation?.name)) {
      setTranslatedTrackTitle(null);
      setIsTranslatingTitle(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setIsTranslatingTitle(true);
      void fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawTitle, targetLang: subtitleLang }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { translated?: string } | null) => {
          if (cancelled) return;
          const translated = data?.translated?.trim();
          setTranslatedTrackTitle(translated || null);
        })
        .catch(() => {
          if (!cancelled) setTranslatedTrackTitle(null);
        })
        .finally(() => {
          if (!cancelled) setIsTranslatingTitle(false);
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [nowPlayingTitle, currentStation?.name, subtitleLang]);

  // Optional live radio speech-to-subtitle capture & AI translation (rolling 6s snippets)
  useEffect(() => {
    if (
      !liveSubtitlesEnabled ||
      !isPlaying ||
      isDirectFallback ||
      !currentStation ||
      typeof MediaRecorder === "undefined"
    ) {
      setIsListeningSpeech(false);
      return;
    }

    const stream = engineRef.current?.getRecordStream();
    if (!stream) {
      setIsListeningSpeech(false);
      return;
    }

    liveSubAbortRef.current = false;
    const mimeType = pickSupportedAudioMimeType();
    let activeRecorder: MediaRecorder | null = null;
    let loopTimer: number | null = null;

    const blobToBase64 = (blob: Blob): Promise<string> =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          resolve(result.includes(",") ? result.split(",")[1] : result);
        };
        reader.onerror = () => reject(new Error("read failed"));
        reader.readAsDataURL(blob);
      });

    const captureOnce = () => {
      if (liveSubAbortRef.current) return;
      if (document.hidden) {
        loopTimer = window.setTimeout(captureOnce, 4000);
        return;
      }

      try {
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 })
          : new MediaRecorder(stream);
        activeRecorder = recorder;
        const chunks: BlobPart[] = [];
        setIsListeningSpeech(true);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          if (liveSubAbortRef.current) return;
          const blob = new Blob(chunks, { type: mimeType || "audio/webm" });
          if (blob.size > 800) {
            try {
              const audioBase64 = await blobToBase64(blob);
              const res = await fetch("/api/live-subtitle", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  audioBase64,
                  mimeType: mimeType || "audio/webm",
                  targetLang: subtitleLang,
                }),
              });
              if (res.ok && !liveSubAbortRef.current) {
                const data = (await res.json()) as {
                  original?: string;
                  translated?: string;
                };
                const line = (data.translated || data.original || "").trim();
                if (line) {
                  setLiveSpeechSubtitle(line);
                  if (liveSubClearTimerRef.current) {
                    window.clearTimeout(liveSubClearTimerRef.current);
                  }
                  liveSubClearTimerRef.current = window.setTimeout(() => {
                    setLiveSpeechSubtitle(null);
                  }, 18_000);
                }
              }
            } catch {
              // ignore transient subtitle errors
            }
          }
          if (!liveSubAbortRef.current) {
            loopTimer = window.setTimeout(captureOnce, 1200);
          }
        };

        recorder.start();
        window.setTimeout(() => {
          if (recorder.state === "recording") {
            try {
              recorder.stop();
            } catch {
              // ignore
            }
          }
        }, 6000);
      } catch {
        setIsListeningSpeech(false);
      }
    };

    captureOnce();

    return () => {
      liveSubAbortRef.current = true;
      setIsListeningSpeech(false);
      if (loopTimer) window.clearTimeout(loopTimer);
      if (activeRecorder && activeRecorder.state === "recording") {
        try {
          activeRecorder.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [liveSubtitlesEnabled, isPlaying, isDirectFallback, currentStation, subtitleLang]);

  const handleToggleLiveSubtitles = useCallback(() => {
    if (!liveSubtitlesEnabled && isDirectFallback) {
      showToast(
        uiLangRef.current === "en"
          ? "Direct stream blocks audio capture — track titles still auto-translate."
          : "Αυτός ο απευθείας σταθμός δεν επιτρέπει λήψη ήχου — οι τίτλοι μεταφράζονται αυτόματα."
      );
      return;
    }
    setLiveSubtitlesEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setLiveSpeechSubtitle(null);
        setIsListeningSpeech(false);
      } else {
        showToast(
          uiLangRef.current === "en"
            ? "Live AI subtitles active — translating spoken radio audio!"
            : "Ζωντανοί υπότιτλοι AI ενεργοί — μεταφράζεται η ζωντανή ομιλία!"
        );
      }
      return next;
    });
  }, [liveSubtitlesEnabled, isDirectFallback, showToast]);

  const subtitleDisplay = useMemo(
    () =>
      buildSubtitleDisplayText({
        langCode: subtitleLang,
        liveTranscript: liveSpeechSubtitle,
        translatedTrack: translatedTrackTitle,
        originalTrack:
          nowPlayingTitle && isMeaningfulTrackTitle(nowPlayingTitle, currentStation?.name)
            ? nowPlayingTitle
            : null,
      }),
    [subtitleLang, liveSpeechSubtitle, translatedTrackTitle, nowPlayingTitle, currentStation?.name]
  );

  // Sleep Timer countdown
  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    if (sleepSecondsLeft <= 0) {
      userPausedRef.current = true;
      audioRef.current?.pause();
      setIsPlaying(false);
      setSleepSecondsLeft(null);
      showToast(
        uiLangRef.current === "en"
          ? "Sleep timer stopped playback."
          : "Ο χρονοδιακόπτης ύπνου σταμάτησε τη μουσική."
      );
      return;
    }
    const timer = window.setInterval(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepSecondsLeft, showToast]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Sync volume & EQ into engine
  useEffect(() => {
    const effectiveVol = muted ? 0 : volume;
    if (engineRef.current && !isDirectFallback) {
      engineRef.current.setVolume(effectiveVol);
    } else if (audioRef.current) {
      audioRef.current.volume = effectiveVol;
    }
  }, [volume, muted, isDirectFallback]);

  useEffect(() => {
    engineRef.current?.setEqGains(eqGains);
  }, [eqGains]);

  // Stop recording safely
  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
  }, []);

  // Play a station (proxied first for EQ + VU + Recording; automatic fallback to direct if needed)
  const playStation = useCallback(
    (
      station: Station,
      listContext?: Station[],
      opts?: { initialTitle?: string | null }
    ) => {
      if (isRecording) {
        stopRecording();
      }
      if (djCutTimerRef.current !== null) {
        window.clearTimeout(djCutTimerRef.current);
        djCutTimerRef.current = null;
      }
      isProbingNextRef.current = false;

      if (listContext && listContext.length > 0) {
        setPlayQueue(listContext);
      }

      // Sync rotation pointer & consume preload if user tuned to it manually
      if (preloadedNextRef.current?.station.id === station.id) {
        preloadedNextRef.current = null;
      }
      const rotIdx = rotationPoolRef.current.findIndex((s) => s.id === station.id);
      if (rotIdx >= 0) {
        rotationIndexRef.current = rotIdx;
      }

      const sessionId = ++playSessionRef.current;
      switchingStationRef.current = true;
      if (switchClearTimerRef.current !== null) {
        window.clearTimeout(switchClearTimerRef.current);
      }
      switchClearTimerRef.current = window.setTimeout(() => {
        if (playSessionRef.current === sessionId) {
          switchingStationRef.current = false;
        }
      }, 4500);

      userPausedRef.current = false;
      setMiniPlayerDismissed(false);
      setCurrentStation(station);
      setNowPlayingTitle(opts?.initialTitle ?? null);
      setTranslatedTrackTitle(null);
      setLiveSpeechSubtitle(null);
      if (liveSubClearTimerRef.current) {
        window.clearTimeout(liveSubClearTimerRef.current);
        liveSubClearTimerRef.current = null;
      }
      setStreamError(null);
      setIsBuffering(true);
      setIsDirectFallback(false);
      triedDirectRef.current = false;

      // Update recently played
      setRecentlyPlayed((prev) => {
        const filtered = prev.filter((s) => s.id !== station.id);
        return [station, ...filtered].slice(0, 12);
      });

      // Notify radio-browser click stats quietly
      if (!station.isCustom) {
        void fetch("/api/station-click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: station.id }),
        });
      }

      const audio = audioRef.current;
      if (!audio) return;

      if (!engineRef.current) {
        engineRef.current = new RadioAudioEngine(audio);
      }

      const startStream = () => {
        if (playSessionRef.current !== sessionId) return;

        if (station.hls) {
          // HLS streams play directly if browser supports it
          setIsDirectFallback(true);
          audio.crossOrigin = null;
          audio.src = station.urlResolved;
          audio.volume = muted ? 0 : volume;
        } else {
          engineRef.current?.ensureInitialized();
          engineRef.current?.setEqGains(eqGains);
          audio.crossOrigin = "anonymous";
          audio.src = `/api/stream?url=${encodeURIComponent(station.urlResolved)}`;
        }

        audio.load();
        audio
          .play()
          .then(() => {
            if (playSessionRef.current !== sessionId) return;
            switchingStationRef.current = false;
            engineRef.current?.resume();
            if (!station.hls) {
              engineRef.current?.restoreVolumeAfterSwitch(muted ? 0 : volume, 160);
            }
            setIsPlaying(true);
            setIsBuffering(false);
          })
          .catch((err: unknown) => {
            if (playSessionRef.current !== sessionId) return;
            const errName = (err as { name?: string })?.name;
            if (errName === "AbortError") return; // superseded by newer switch
            switchingStationRef.current = false;
            setIsBuffering(false);
            setIsPlaying(false);
            setStreamError(
              uiLangRef.current === "en"
                ? "Auto-start blocked — press Play again."
                : "Αδυναμία αυτόματης εκκίνησης — πάτα Αναπαραγωγή ξανά."
            );
          });
      };

      // Smooth micro-fade out if switching away from an actively playing station
      if (!audio.paused && !station.hls && engineRef.current) {
        engineRef.current.fadeOutForSwitch(65);
        window.setTimeout(startStream, 65);
      } else {
        startStream();
      }
    },
    [isRecording, stopRecording, muted, volume, eqGains]
  );

  // Audio Element event handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handlePlaying = () => {
      switchingStationRef.current = false;
      autoSkipCountRef.current = 0;
      if (switchClearTimerRef.current !== null) {
        window.clearTimeout(switchClearTimerRef.current);
        switchClearTimerRef.current = null;
      }
      setIsPlaying(true);
      setIsBuffering(false);
      setStreamError(null);
    };
    const handleWaiting = () => {
      if (!userPausedRef.current) {
        setIsBuffering(true);
      }
    };
    const handlePause = () => {
      // Suppress transient pause emitted by audio.load() during station switching
      if (switchingStationRef.current) return;
      setIsPlaying(false);
      setIsBuffering(false);
    };
    const handleError = () => {
      if (!currentStation) return;
      const errSession = playSessionRef.current;
      // Try direct fallback once if proxy stream failed
      if (!triedDirectRef.current && !isDirectFallback) {
        triedDirectRef.current = true;
        setIsDirectFallback(true);
        audio.crossOrigin = null;
        audio.src = currentStation.urlResolved;
        audio.volume = muted ? 0 : volume;
        audio.load();
        void audio.play().catch((err: unknown) => {
          if (playSessionRef.current !== errSession) return;
          if ((err as { name?: string })?.name === "AbortError") return;
          switchingStationRef.current = false;
          setIsPlaying(false);
          setIsBuffering(false);
          setStreamError(
            uiLangRef.current === "en"
              ? "Station is not responding right now."
              : "Ο σταθμός δεν αποκρίνεται αυτή τη στιγμή."
          );
        });
        return;
      }
      switchingStationRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);

      // In Auto-DJ / Schedule mode, skip dead stations automatically (max 3 consecutive)
      if (
        autoDjActiveRef.current &&
        !userPausedRef.current &&
        autoSkipCountRef.current < 3
      ) {
        autoSkipCountRef.current += 1;
        showToast(
          uiLangRef.current === "en"
            ? `${currentStation.name} unavailable — skipping to next station...`
            : `Ο σταθμός ${currentStation.name} δεν αποκρίθηκε — μετάβαση στον επόμενο...`
        );
        window.setTimeout(() => {
          if (playSessionRef.current === errSession && !userPausedRef.current) {
            triggerSongEndAdvanceRef.current?.(true);
          }
        }, 350);
        return;
      }

      setStreamError(
        uiLangRef.current === "en"
          ? "Station unavailable. Try another one."
          : "Ο σταθμός δεν είναι διαθέσιμος. Δοκίμασε έναν άλλο."
      );
    };

    audio.addEventListener("playing", handlePlaying);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("error", handleError);
    return () => {
      audio.removeEventListener("playing", handlePlaying);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleError);
    };
  }, [currentStation, isDirectFallback, muted, volume, showToast]);

  const handlePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!currentStation) {
      if (stations.length > 0) playStation(stations[0], stations);
      return;
    }
    if (!audio) return;

    if (isPlaying) {
      userPausedRef.current = true;
      audio.pause();
      if (isRecording) stopRecording();
    } else if (!audio.src || audio.src === window.location.href) {
      userPausedRef.current = false;
      setMiniPlayerDismissed(false);
      playStation(currentStation, playQueue.length ? playQueue : stations);
    } else {
      userPausedRef.current = false;
      setMiniPlayerDismissed(false);
      engineRef.current?.resume();
      setIsBuffering(true);
      void audio.play().catch(() => playStation(currentStation));
    }
  }, [currentStation, stations, isPlaying, isRecording, stopRecording, playStation, playQueue]);

  const handleStop = useCallback(() => {
    userPausedRef.current = true;
    playSessionRef.current += 1;
    switchingStationRef.current = false;
    if (switchClearTimerRef.current !== null) {
      window.clearTimeout(switchClearTimerRef.current);
      switchClearTimerRef.current = null;
    }
    if (djCutTimerRef.current !== null) {
      window.clearTimeout(djCutTimerRef.current);
      djCutTimerRef.current = null;
    }
    const audio = audioRef.current;
    if (isRecording) stopRecording();
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlaying(false);
    setIsBuffering(false);
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = "none";
      } catch {
        // ignore unsupported mediaSession states
      }
    }
  }, [isRecording, stopRecording]);

  const handleMinimizeToMiniPlayer = useCallback(() => {
    setMiniPlayerDismissed(false);
    setIsReceiverDocked(true);
    showToast(
      uiLangRef.current === "en"
        ? "Minimized — music keeps playing until you press Stop or X."
        : "Ελαχιστοποιήθηκε — η μουσική συνεχίζει μέχρι να πατήσεις Stop ή X."
    );
  }, [showToast]);

  const handleExpandFromMiniPlayer = useCallback(() => {
    setIsReceiverDocked(false);
    setMiniPlayerDismissed(false);
    window.setTimeout(() => {
      receiverWrapperRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }, []);

  const handleCloseMiniPlayer = useCallback(() => {
    handleStop();
    setIsReceiverDocked(false);
    setMiniPlayerDismissed(true);
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
      pipWindowRef.current = null;
      setIsPipOpen(false);
    }
  }, [handleStop]);

  const handleNext = useCallback(() => {
    const list = playQueue.length ? playQueue : stations;
    if (!list.length) return;
    const idx = currentStation ? list.findIndex((s) => s.id === currentStation.id) : -1;
    const next = list[(idx + 1) % list.length];
    playStation(next, list);
  }, [playQueue, stations, currentStation, playStation]);

  const handlePrev = useCallback(() => {
    const list = playQueue.length ? playQueue : stations;
    if (!list.length) return;
    const idx = currentStation ? list.findIndex((s) => s.id === currentStation.id) : 0;
    const prev = list[(idx - 1 + list.length) % list.length];
    playStation(prev, list);
  }, [playQueue, stations, currentStation, playStation]);

  // Keep references for Document PiP & background media callbacks
  const playbackActionsRef = useRef({
    playPause: handlePlayPause,
    stop: handleStop,
    prev: handlePrev,
    next: handleNext,
  });
  useEffect(() => {
    playbackActionsRef.current = {
      playPause: handlePlayPause,
      stop: handleStop,
      prev: handlePrev,
      next: handleNext,
    };
  }, [handlePlayPause, handleStop, handlePrev, handleNext]);

  // Update floating Document Picture-in-Picture window content safely via DOM APIs
  const updatePipWindow = useCallback(
    (win: Window) => {
      if (win.closed) return;
      const doc = win.document;
      const stationEl = doc.getElementById("gs75-pip-station");
      const titleEl = doc.getElementById("gs75-pip-title");
      const playBtn = doc.getElementById("gs75-pip-play");
      const isEn = uiLang === "en";

      if (stationEl) {
        stationEl.textContent =
          currentStation?.name || (isEn ? "Global Spirit 75" : "Global Spirit 75");
      }
      if (titleEl) {
        titleEl.textContent = isBuffering
          ? isEn
            ? "Connecting..."
            : "Σύνδεση..."
          : nowPlayingTitle ||
            (isPlaying
              ? isEn
                ? "Live broadcast"
                : "Ζωντανή μετάδοση"
              : isEn
                ? "Stopped"
                : "Σταματημένο");
      }
      if (playBtn) {
        playBtn.textContent = isPlaying ? "⏸" : "▶";
        playBtn.setAttribute(
          "aria-label",
          isPlaying ? (isEn ? "Pause" : "Παύση") : isEn ? "Play" : "Αναπαραγωγή"
        );
      }
    },
    [currentStation?.name, isBuffering, isPlaying, nowPlayingTitle, uiLang]
  );

  useEffect(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      updatePipWindow(pipWindowRef.current);
    }
  }, [updatePipWindow]);

  const handleTogglePip = useCallback(async () => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
      pipWindowRef.current = null;
      setIsPipOpen(false);
      return;
    }
    const dpi = (
      window as unknown as {
        documentPictureInPicture?: {
          requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;
    if (!dpi) return;

    try {
      const pipWin = await dpi.requestWindow({ width: 390, height: 112 });
      pipWindowRef.current = pipWin;
      setIsPipOpen(true);

      const doc = pipWin.document;
      doc.title = "Global Spirit 75";
      doc.body.style.cssText =
        "margin:0;padding:14px 16px;background:#16110e;color:#f5ead8;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:space-between;gap:12px;height:100vh;box-sizing:border-box;overflow:hidden;";

      const info = doc.createElement("div");
      info.style.cssText = "min-width:0;flex:1;";

      const stationEl = doc.createElement("div");
      stationEl.id = "gs75-pip-station";
      stationEl.style.cssText =
        "font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f5ead8;";

      const titleEl = doc.createElement("div");
      titleEl.id = "gs75-pip-title";
      titleEl.style.cssText =
        "font-size:12px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#eab308;";

      info.appendChild(stationEl);
      info.appendChild(titleEl);

      const controls = doc.createElement("div");
      controls.style.cssText = "display:flex;align-items:center;gap:6px;flex-shrink:0;";

      const makeBtn = (
        id: string,
        label: string,
        aria: string,
        style: string,
        onClick: () => void
      ) => {
        const b = doc.createElement("button");
        b.id = id;
        b.type = "button";
        b.textContent = label;
        b.setAttribute("aria-label", aria);
        b.style.cssText = style;
        b.addEventListener("click", onClick);
        return b;
      };

      const roundStyle =
        "width:34px;height:34px;border-radius:999px;border:1px solid #3a2d24;background:#241c17;color:#f5ead8;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;";
      const playStyle =
        "width:38px;height:38px;border-radius:999px;border:none;background:#e0a42b;color:#1a130b;font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;";

      controls.appendChild(
        makeBtn("gs75-pip-prev", "⏮", "Previous", roundStyle, () =>
          playbackActionsRef.current.prev()
        )
      );
      controls.appendChild(
        makeBtn("gs75-pip-play", isPlaying ? "⏸" : "▶", "Play/Pause", playStyle, () =>
          playbackActionsRef.current.playPause()
        )
      );
      controls.appendChild(
        makeBtn("gs75-pip-next", "⏭", "Next", roundStyle, () =>
          playbackActionsRef.current.next()
        )
      );
      controls.appendChild(
        makeBtn("gs75-pip-stop", "■", "Stop", roundStyle, () =>
          playbackActionsRef.current.stop()
        )
      );
      controls.appendChild(
        makeBtn("gs75-pip-close", "✕", "Close", roundStyle, () => {
          playbackActionsRef.current.stop();
          pipWin.close();
        })
      );

      doc.body.appendChild(info);
      doc.body.appendChild(controls);
      updatePipWindow(pipWin);

      pipWin.addEventListener("pagehide", () => {
        pipWindowRef.current = null;
        setIsPipOpen(false);
      });
    } catch {
      setIsPipOpen(false);
    }
  }, [isPlaying, updatePipWindow]);

  // Auto-show compact bottom mini-player when scrolled past the full receiver deck
  useEffect(() => {
    const el = receiverWrapperRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsDeckOutOfView(!entry.isIntersecting);
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Native Media Session API (Android lock screen / notification card + PC media keys)
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    if (currentStation) {
      const countryLabel = currentStation.countryCode
        ? getLocalizedCountryName(currentStation.countryCode, uiLang, currentStation.country)
        : currentStation.country || "";
      const artUrl = currentStation.favicon
        ? currentStation.favicon
        : new URL(VINYL_COVER_IMAGE, window.location.origin).href;
      try {
        ms.metadata = new MediaMetadata({
          title:
            nowPlayingTitle ||
            (uiLang === "en" ? "Live broadcast" : "Ζωντανή μετάδοση"),
          artist: currentStation.name,
          album: countryLabel ? `Global Spirit 75 · ${countryLabel}` : "Global Spirit 75",
          artwork: [
            { src: artUrl, sizes: "192x192", type: "image/png" },
            { src: artUrl, sizes: "512x512", type: "image/png" },
          ],
        });
      } catch {
        // ignore invalid artwork urls on strict browsers
      }
      ms.playbackState = isPlaying ? "playing" : userPausedRef.current ? "paused" : "none";
    } else {
      ms.playbackState = "none";
    }
  }, [currentStation, isPlaying, nowPlayingTitle, uiLang]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const setHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // ignore unsupported action handlers
      }
    };

    setHandler("play", () => {
      userPausedRef.current = false;
      const audio = audioRef.current;
      if (audio && audio.src && audio.src !== window.location.href) {
        engineRef.current?.resume();
        void audio.play().catch(() => playbackActionsRef.current.playPause());
      } else {
        playbackActionsRef.current.playPause();
      }
    });
    setHandler("pause", () => {
      userPausedRef.current = true;
      audioRef.current?.pause();
    });
    setHandler("stop", () => {
      playbackActionsRef.current.stop();
    });
    setHandler("previoustrack", () => playbackActionsRef.current.prev());
    setHandler("nexttrack", () => playbackActionsRef.current.next());

    return () => {
      setHandler("play", null);
      setHandler("pause", null);
      setHandler("stop", null);
      setHandler("previoustrack", null);
      setHandler("nexttrack", null);
    };
  }, []);

  // Keep audio alive when switching tabs, minimizing PC window, or backgrounding on Android
  useEffect(() => {
    const keepAlive = () => {
      if (userPausedRef.current) return;
      const audio = audioRef.current;
      if (!audio || !audio.src || audio.src === window.location.href) return;
      engineRef.current?.resume();
      if (audio.paused) {
        void audio.play().catch(() => {
          // browser may require gesture only if playback had never started
        });
      }
    };

    document.addEventListener("visibilitychange", keepAlive);
    window.addEventListener("focus", keepAlive);
    return () => {
      document.removeEventListener("visibilitychange", keepAlive);
      window.removeEventListener("focus", keepAlive);
    };
  }, []);

  // Live browser tab title while playing so users see current song from any PC tab
  useEffect(() => {
    const baseTitle =
      uiLang === "en"
        ? "Global Spirit 75 — Retro Online Radio"
        : "Global Spirit 75 — Ρετρό Online Ραδιόφωνο";
    if (isPlaying && currentStation) {
      document.title = nowPlayingTitle
        ? `▶ ${nowPlayingTitle} — ${currentStation.name}`
        : `▶ ${currentStation.name} — Global Spirit 75`;
    } else {
      document.title = baseTitle;
    }
  }, [currentStation, isPlaying, nowPlayingTitle, uiLang]);

  const showMiniPlayer = Boolean(
    currentStation && !miniPlayerDismissed && (isReceiverDocked || isDeckOutOfView)
  );

  // "Τυχαίο Ταξίδι" — fetch a random live station from anywhere in the world!
  const handleRandomJump = async () => {
    try {
      const res = await fetch("/api/stations?order=random&limit=12");
      const data = (await res.json()) as { stations?: Station[] };
      const pool = (data.stations || []).filter((s) => !s.hls);
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        playStation(picked, pool);
        const flag = getCountryFlag(picked.countryCode);
        const cLabel = getLocalizedCountryName(picked.countryCode, uiLang, picked.country);
        showToast(
          uiLang === "en"
            ? `Tuned to: ${picked.name} ${flag ? `(${flag} ${cLabel})` : ""}`
            : `Συντονισμός σε: ${picked.name} ${flag ? `(${flag} ${cLabel})` : ""}`
        );
      }
    } catch {
      showToast(
        uiLang === "en"
          ? "Failed to pick a random station."
          : "Αποτυχία τυχαίας επιλογής σταθμού."
      );
    }
  };

  // Start / Stop Live Recording
  const handleToggleRecord = () => {
    if (isRecording) {
      stopRecording();
      return;
    }

    if (!currentStation) return;
    if (!isPlaying) {
      showToast(
        uiLang === "en"
          ? "Start playback first to record."
          : "Ξεκίνα πρώτα την ακρόαση για να ηχογραφήσεις."
      );
      return;
    }
    if (isDirectFallback) {
      showToast(
        uiLang === "en"
          ? "This direct stream does not allow browser recording."
          : "Αυτός ο σταθμός παίζει σε απευθείας ροή και δεν επιτρέπει εγγραφή στον περιηγητή."
      );
      return;
    }

    const stream = engineRef.current?.getRecordStream();
    if (!stream || typeof MediaRecorder === "undefined") {
      showToast(
        uiLang === "en"
          ? "Your browser does not support stream recording."
          : "Ο περιηγητής δεν υποστηρίζει ηχογράφηση ροής."
      );
      return;
    }

    const mimeType = pickSupportedAudioMimeType();
    try {
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recordStartMetaRef.current = {
        stationName: currentStation.name,
        stationCountry: getLocalizedCountryName(
          currentStation.countryCode,
          uiLang,
          currentStation.country
        ),
        trackTitle:
          nowPlayingTitle ||
          (uiLang === "en"
            ? `Recording ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
            : `Εκπομπή ${new Date().toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit" })}`),
        startedAt: Date.now(),
        mimeType: mimeType || recorder.mimeType || "audio/webm",
      };

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const meta = recordStartMetaRef.current;
        if (!meta) return;
        const blob = new Blob(recordChunksRef.current, { type: meta.mimeType });
        const durationSec = Math.max(1, Math.round((Date.now() - meta.startedAt) / 1000));
        if (blob.size < 1000) {
          showToast(
            uiLangRef.current === "en"
              ? "Recording was too short and was not saved."
              : "Η εγγραφή ήταν πολύ σύντομη και δεν αποθηκεύτηκε."
          );
          return;
        }
        const entry: RecordingEntry = {
          id: `rec-${Date.now()}`,
          stationName: meta.stationName,
          stationCountry: meta.stationCountry,
          trackTitle: meta.trackTitle,
          createdAt: Date.now(),
          durationSec,
          sizeBytes: blob.size,
          mimeType: meta.mimeType,
          blob,
        };
        await saveRecording(entry);
        setRecordings((prev) => [entry, ...prev]);
        setLastSavedRecording(entry);
        setRecordingSeconds(0);
        showToast(
          uiLangRef.current === "en"
            ? "Saved to your Recordings Archive."
            : "Η εκπομπή αποθηκεύτηκε στο Αρχείο Ηχογραφήσεων."
        );
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setLastSavedRecording(null);
      setRecordingSeconds(0);
      setIsRecording(true);
      showToast(uiLang === "en" ? "Recording started!" : "Η ηχογράφηση ξεκίνησε!");
    } catch {
      showToast(
        uiLang === "en" ? "Could not start recording." : "Αδυναμία έναρξης ηχογράφησης."
      );
    }
  };

  // Toggle favorite / move to category
  const handleToggleFavorite = (station: Station, categoryId: string) => {
    setFavorites((prev) => {
      const existing = prev[station.id];
      if (existing && existing.categoryId === categoryId) {
        const copy = { ...prev };
        delete copy[station.id];
        showToast(
          uiLang === "en"
            ? `Removed from favorites: ${station.name}`
            : `Αφαιρέθηκε από τα αγαπημένα: ${station.name}`
        );
        return copy;
      }
      const cat = categories.find((c) => c.id === categoryId);
      const catName = cat
        ? getLocalizedCategoryName(cat, uiLang)
        : uiLang === "en"
          ? "Favorites"
          : "Αγαπημένα";
      showToast(
        uiLang === "en" ? `Saved to "${catName}"` : `Αποθηκεύτηκε στο «${catName}»`
      );
      return {
        ...prev,
        [station.id]: {
          station,
          categoryId,
          savedAt: Date.now(),
        },
      };
    });
  };

  // Add favorite category
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    const id = `cat-${Date.now()}`;
    setCategories((prev) => [...prev, { id, name: clean }]);
    setNewCategoryName("");
    setSelectedFavCategory(id);
    showToast(
      uiLang === "en" ? `Created folder "${clean}"` : `Δημιουργήθηκε ο φάκελος «${clean}»`
    );
  };

  const handleDeleteCategory = (catId: string) => {
    if (catId === "general") return;
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    setFavorites((prev) => {
      const next: Record<string, SavedFavorite> = {};
      for (const [key, fav] of Object.entries(prev)) {
        next[key] = fav.categoryId === catId ? { ...fav, categoryId: "general" } : fav;
      }
      return next;
    });
    if (selectedFavCategory === catId) setSelectedFavCategory("all");
  };

  const handleAddCustomStation = (station: Station, categoryId: string) => {
    setCustomStations((prev) => [station, ...prev]);
    setFavorites((prev) => ({
      ...prev,
      [station.id]: { station, categoryId, savedAt: Date.now() },
    }));
    showToast(
      uiLang === "en"
        ? `Added station "${station.name}"`
        : `Προστέθηκε ο σταθμός «${station.name}»`
    );
  };

  const handleDeleteCustomStation = (stationId: string) => {
    setCustomStations((prev) => prev.filter((s) => s.id !== stationId));
    setFavorites((prev) => {
      const copy = { ...prev };
      delete copy[stationId];
      return copy;
    });
    showToast(
      uiLang === "en" ? "Custom station deleted." : "Ο προσαρμοσμένος σταθμός διαγράφηκε."
    );
  };

  // EQ handlers
  const handleChangeEqGain = (idx: number, val: number) => {
    setEqGains((prev) => {
      const next = [...prev] as [number, number, number, number, number];
      next[idx] = val;
      return next;
    });
    setActiveEqPresetId("custom");
  };

  const handleApplyEqPreset = (presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setEqGains([...found.gains] as [number, number, number, number, number]);
    setActiveEqPresetId(presetId);
  };

  // Helper: launch an automatic rotating program directly from AI concierge stations
  const startProgramFromAiResult = useCallback(
    (typed: AiSearchResult) => {
      if (typed.stations.length === 0) return;
      const nonHls = typed.stations.filter((s) => !s.hls);
      const pool = nonHls.length > 0 ? nonHls : typed.stations;
      const genre = (typed.plan.tag || "all").toLowerCase();
      const countryCode = (typed.plan.countryCode || "ALL").toUpperCase();
      const intervalMin = typed.plan.intervalMin && typed.plan.intervalMin >= 1 ? typed.plan.intervalMin : 15;
      const switchMode = typed.plan.switchMode === "interval" ? "interval" : "track";
      const key = `tag:${genre}|cc:${countryCode}`;

      rotationPoolRef.current = pool;
      rotationPoolKeyRef.current = key;
      rotationIndexRef.current = 0;

      setSchedulerEnabled(false);
      setActiveBlockId(null);
      setInstantRotation({
        active: true,
        label: typed.plan.suggestedQueryLabel || typed.query,
        genre,
        countryCode,
        intervalMin: switchMode === "track" ? 4 : intervalMin,
        switchMode,
      });
      setNextSwitchSeconds(switchMode === "track" ? null : intervalMin * 60);
      setTrackSwitchStatus(switchMode === "track" ? "listening" : null);

      const first = pool[0];
      playStation(first, pool);
      showToast(
        switchMode === "track"
          ? uiLangRef.current === "en"
            ? `Auto program "${typed.plan.suggestedQueryLabel}" (per song): ${first.name}`
            : `Αυτόματο πρόγραμμα «${typed.plan.suggestedQueryLabel}» (ανά τραγούδι): ${first.name}`
          : uiLangRef.current === "en"
            ? `Auto program "${typed.plan.suggestedQueryLabel}" (${intervalMin}′): ${first.name}`
            : `Αυτόματο πρόγραμμα «${typed.plan.suggestedQueryLabel}» (${intervalMin}′): ${first.name}`
      );
    },
    [playStation, showToast]
  );

  // Save / remove an AI Guide search for instant replay later
  const handleToggleSaveAiSearch = useCallback(
    (res: AiSearchResult) => {
      const key = res.query.trim().replace(/\s+/g, " ").toLowerCase();
      const exists = savedAiSearches.some(
        (item) => item.query.trim().replace(/\s+/g, " ").toLowerCase() === key
      );
      if (exists) {
        setSavedAiSearches((prev) =>
          prev.filter(
            (item) => item.query.trim().replace(/\s+/g, " ").toLowerCase() !== key
          )
        );
        showToast(
          uiLangRef.current === "en"
            ? "Removed from saved searches."
            : "Αφαιρέθηκε από τις αποθηκευμένες αναζητήσεις."
        );
        return;
      }
      const entry: SavedAiSearch = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        query: res.query.trim(),
        label: res.plan.suggestedQueryLabel || res.query.trim(),
        plan: res.plan,
        stations: res.stations.slice(0, 30),
        savedAt: Date.now(),
      };
      setSavedAiSearches((prev) => [entry, ...prev].slice(0, 25));
      showToast(
        uiLangRef.current === "en"
          ? `Saved "${entry.label}" for instant replay!`
          : `Αποθηκεύτηκε «${entry.label}» για άμεση αναπαραγωγή!`
      );
    },
    [savedAiSearches, showToast]
  );

  const handleOpenSavedAiSearch = useCallback((item: SavedAiSearch) => {
    setAiError(null);
    setAiResult({
      query: item.query,
      plan: item.plan,
      stations: item.stations,
    });
  }, []);

  const handlePlaySavedAiSearch = useCallback(
    (item: SavedAiSearch) => {
      setAiError(null);
      const replay: AiSearchResult = {
        query: item.query,
        plan: {
          ...item.plan,
          startProgram: true,
          autoPlay: true,
        },
        stations: item.stations,
      };
      setAiResult(replay);
      startProgramFromAiResult(replay);
    },
    [startProgramFromAiResult]
  );

  const handleDeleteSavedAiSearch = useCallback(
    (id: string) => {
      setSavedAiSearches((prev) => prev.filter((item) => item.id !== id));
      showToast(
        uiLangRef.current === "en"
          ? "Saved search deleted."
          : "Η αποθηκευμένη αναζήτηση διαγράφηκε."
      );
    },
    [showToast]
  );

  // AI natural-language station search
  const handleAiSearch = async (query: string, autoPlayFirst = false) => {
    setAiLoading(true);
    setAiError(null);
    setActiveTab("ai");
    try {
      const res = await fetch("/api/ai-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(
          data?.error || (uiLang === "en" ? "AI search failed." : "Αποτυχία αναζήτησης AI.")
        );
        return;
      }
      const typed = data as AiSearchResult;
      setAiResult(typed);
      if (typed.stations.length > 0) {
        setPlayQueue(typed.stations);
        if (typed.plan.startProgram) {
          startProgramFromAiResult(typed);
        } else if (autoPlayFirst || typed.plan.autoPlay) {
          const playable = typed.stations.find((s) => !s.hls) || typed.stations[0];
          playStation(playable, typed.stations);
          showToast(
            uiLang === "en"
              ? `Tuned to: ${playable.name}`
              : `Συντονισμός σε: ${playable.name}`
          );
        }
      }
    } catch {
      setAiError(
        uiLang === "en"
          ? "Connection error. Please try again."
          : "Παρουσιάστηκε σφάλμα σύνδεσης. Δοκίμασε ξανά."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Recordings archive actions
  const handleDeleteRecording = async (id: string) => {
    await deleteRecording(id);
    setRecordings((prev) => prev.filter((r) => r.id !== id));
    setLastSavedRecording((prev) => (prev?.id === id ? null : prev));
    showToast(uiLang === "en" ? "Recording deleted." : "Η εγγραφή διαγράφηκε.");
  };

  const handleRenameRecording = async (id: string, title: string) => {
    await renameRecording(id, title);
    setRecordings((prev) => prev.map((r) => (r.id === id ? { ...r, trackTitle: title } : r)));
    setLastSavedRecording((prev) => (prev?.id === id ? { ...prev, trackTitle: title } : prev));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        handlePlayPause();
      } else if (e.code === "ArrowRight") {
        handleNext();
      } else if (e.code === "ArrowLeft") {
        handlePrev();
      } else if (e.key.toLowerCase() === "m") {
        setMuted((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePlayPause, handleNext, handlePrev]);

  // Helper: fetch or reuse a live pool of stations for auto-DJ rotation
  // In "track" mode, probes candidate stations in parallel to catch a fresh song start!
  const fetchAndPlayFromRotation = useCallback(
    async (
      spec: {
        label: string;
        genre: string;
        countryCode: string;
        poolStationIds?: string[];
        switchMode?: "interval" | "track";
      },
      advanceIndex: boolean
    ) => {
      if (isProbingNextRef.current) return;

      const key = spec.poolStationIds
        ? `fav:${spec.poolStationIds.join(",")}`
        : `tag:${spec.genre}|cc:${spec.countryCode}`;

      let pool = rotationPoolRef.current;

      if (rotationPoolKeyRef.current !== key || pool.length === 0) {
        if (spec.poolStationIds && spec.poolStationIds.length > 0) {
          pool = spec.poolStationIds
            .map((id) => favorites[id]?.station)
            .filter((s): s is Station => Boolean(s));
        } else {
          try {
            const params = new URLSearchParams({
              order: "votes",
              limit: "35",
            });
            if (spec.genre && spec.genre !== "all") params.set("tag", spec.genre);
            if (spec.countryCode && spec.countryCode !== "ALL") {
              params.set("countryCode", spec.countryCode);
            }
            const res = await fetch(`/api/stations?${params.toString()}`);
            const data = (await res.json()) as { stations?: Station[] };
            pool = (data.stations || []).filter((s) => !s.hls);
            if (pool.length === 0) {
              pool = data.stations || [];
            }
          } catch {
            showToast(
              uiLangRef.current === "en"
                ? "Failed to load stations for this schedule."
                : "Αποτυχία φόρτωσης σταθμών για το πρόγραμμα."
            );
            return;
          }
        }
        rotationPoolRef.current = pool;
        rotationPoolKeyRef.current = key;
        rotationIndexRef.current = 0;
      }

      if (pool.length === 0) {
        showToast(
          uiLangRef.current === "en"
            ? "No stations found for this schedule slot."
            : "Δεν βρέθηκαν σταθμοί για αυτή τη ζώνη προγράμματος."
        );
        return;
      }

      const useTrackProbe = spec.switchMode === "track" && pool.length > 1;
      let chosen: Station;
      let probedTitle: string | null = null;
      let probedFreshStart = false;

      if (
        useTrackProbe &&
        advanceIndex &&
        isPreloadCandidateValid(
          preloadedNextRef.current,
          key,
          currentStation?.id || null,
          Date.now()
        )
      ) {
        // Instant DJ cut: consume pre-probed station with 0ms probe delay!
        const ready = preloadedNextRef.current!;
        preloadedNextRef.current = null;
        chosen = ready.station;
        probedTitle = ready.title;
        probedFreshStart = ready.freshStart;
        const idxInPool = pool.findIndex((s) => s.id === chosen.id);
        if (idxInPool >= 0) rotationIndexRef.current = idxInPool;
      } else if (useTrackProbe) {
        isProbingNextRef.current = true;
        setTrackSwitchStatus("probing");
        try {
          const nextStartIdx = advanceIndex
            ? (rotationIndexRef.current + 1) % pool.length
            : rotationIndexRef.current % pool.length;
          const candidates = pickProbeUrls(
            pool,
            nextStartIdx,
            currentStation?.id || null,
            recentSwitchedIdsRef.current,
            8
          );
          const stationNames: Record<string, string> = {};
          for (const c of candidates) stationNames[c.urlResolved] = c.name;

          const probeRes = await fetch("/api/probe-stations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              urls: candidates.map((c) => c.urlResolved),
              stationNames,
            }),
          });

          if (probeRes.ok) {
            const probeData = (await probeRes.json()) as {
              results?: ProbeCandidateResult[];
              bestUrl?: string | null;
              bestTitle?: string | null;
              bestFreshStart?: boolean;
            };
            const matched = probeData.bestUrl
              ? candidates.find((c) => c.urlResolved === probeData.bestUrl)
              : null;
            if (matched) {
              chosen = matched;
              probedTitle = probeData.bestTitle || null;
              probedFreshStart = Boolean(probeData.bestFreshStart);
              const idxInPool = pool.findIndex((s) => s.id === matched.id);
              if (idxInPool >= 0) rotationIndexRef.current = idxInPool;
            } else {
              if (advanceIndex) {
                rotationIndexRef.current = (rotationIndexRef.current + 1) % pool.length;
              }
              chosen = pool[rotationIndexRef.current % pool.length];
            }
          } else {
            if (advanceIndex) {
              rotationIndexRef.current = (rotationIndexRef.current + 1) % pool.length;
            }
            chosen = pool[rotationIndexRef.current % pool.length];
          }
        } catch {
          if (advanceIndex) {
            rotationIndexRef.current = (rotationIndexRef.current + 1) % pool.length;
          }
          chosen = pool[rotationIndexRef.current % pool.length];
        } finally {
          isProbingNextRef.current = false;
        }
      } else {
        if (advanceIndex) {
          rotationIndexRef.current = (rotationIndexRef.current + 1) % pool.length;
        }
        chosen = pool[rotationIndexRef.current % pool.length];
      }

      // Track last 4 switched stations to avoid rapid repeats
      recentSwitchedIdsRef.current = [
        chosen.id,
        ...recentSwitchedIdsRef.current.filter((id) => id !== chosen.id),
      ].slice(0, 4);

      // Pre-seed track detector and Now Playing title instantaneously from probe result
      trackDetectorRef.current = createTrackDetectorState(
        chosen.id,
        Date.now(),
        probedTitle,
        chosen.name
      );

      playStation(chosen, pool, { initialTitle: probedTitle });

      if (spec.switchMode === "track") {
        setNextSwitchSeconds(null);
        setTrackSwitchStatus(trackDetectorRef.current.baselineNorm ? "tracking" : "listening");
      }

      if (probedFreshStart && probedTitle) {
        showToast(
          uiLangRef.current === "en"
            ? `New song started on ${chosen.name}: ${probedTitle}`
            : `Νέο τραγούδι στον ${chosen.name}: ${probedTitle}`
        );
      } else if (probedTitle && spec.switchMode === "track") {
        showToast(
          uiLangRef.current === "en"
            ? `${chosen.name} · ${probedTitle}`
            : `${chosen.name} · ${probedTitle}`
        );
      } else {
        showToast(
          uiLangRef.current === "en"
            ? `Schedule "${spec.label}": ${chosen.name}`
            : `Πρόγραμμα «${spec.label}»: ${chosen.name}`
        );
      }
    },
    [favorites, playStation, showToast, currentStation?.id]
  );

  // Keep song-end advance ref synced with the latest rotation spec
  useEffect(() => {
    triggerSongEndAdvanceRef.current = (forceAnyMode = false) => {
      if (instantRotation.active && (forceAnyMode || instantRotation.switchMode === "track")) {
        void fetchAndPlayFromRotation(instantRotation, true);
      } else if (
        activeScheduleBlock &&
        (forceAnyMode ||
          activeScheduleBlock.switchOnTrackEnd ||
          activeScheduleBlock.rotateEveryMin === -1)
      ) {
        void fetchAndPlayFromRotation(
          {
            label: activeScheduleBlock.title,
            genre: activeScheduleBlock.genre,
            countryCode: activeScheduleBlock.countryCode,
            switchMode:
              activeScheduleBlock.switchOnTrackEnd || activeScheduleBlock.rotateEveryMin === -1
                ? "track"
                : "interval",
          },
          true
        );
      } else if (perSongEnabled) {
        handleNext();
      }
    };
  }, [instantRotation, activeScheduleBlock, perSongEnabled, fetchAndPlayFromRotation, handleNext]);

  // Background pre-prober: always keep the next fresh station queued in RAM so DJ cuts happen in 0ms
  useEffect(() => {
    if (!isTrackSwitchActive || !isPlaying || !currentStation) return;

    const spec = instantRotation.active && instantRotation.switchMode === "track"
      ? instantRotation
      : activeScheduleBlock
        ? {
            genre: activeScheduleBlock.genre,
            countryCode: activeScheduleBlock.countryCode,
            poolStationIds: undefined as string[] | undefined,
          }
        : null;
    if (!spec) return;

    const poolKey = spec.poolStationIds
      ? `fav:${spec.poolStationIds.join(",")}`
      : `tag:${spec.genre}|cc:${spec.countryCode}`;

    let cancelled = false;
    const runPreprobe = async () => {
      if (cancelled || preloadInFlightRef.current || isProbingNextRef.current) return;
      const pool = rotationPoolRef.current;
      if (pool.length <= 1 || rotationPoolKeyRef.current !== poolKey) return;

      const nextStartIdx = (rotationIndexRef.current + 1) % pool.length;
      const candidates = pickProbeUrls(
        pool,
        nextStartIdx,
        currentStation.id,
        recentSwitchedIdsRef.current,
        8
      );
      if (candidates.length === 0) return;

      preloadInFlightRef.current = true;
      try {
        const stationNames: Record<string, string> = {};
        for (const c of candidates) stationNames[c.urlResolved] = c.name;
        const probeRes = await fetch("/api/probe-stations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            urls: candidates.map((c) => c.urlResolved),
            stationNames,
          }),
        });
        if (!probeRes.ok || cancelled) return;
        const data = (await probeRes.json()) as {
          bestUrl?: string | null;
          bestTitle?: string | null;
          bestFreshStart?: boolean;
        };
        const matched = data.bestUrl
          ? candidates.find((c) => c.urlResolved === data.bestUrl)
          : candidates[0];
        if (matched && !cancelled) {
          preloadedNextRef.current = {
            station: matched,
            title: data.bestTitle || null,
            freshStart: Boolean(data.bestFreshStart),
            probedAt: Date.now(),
            poolKey,
          };
        }
      } catch {
        // silent background fallback
      } finally {
        preloadInFlightRef.current = false;
      }
    };

    const initialTimer = window.setTimeout(() => void runPreprobe(), 2500);
    const refreshTimer = window.setInterval(() => void runPreprobe(), 45_000);
    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(refreshTimer);
    };
  }, [isTrackSwitchActive, isPlaying, currentStation, instantRotation, activeScheduleBlock]);

  // Instant Auto-DJ Rotation Handlers
  const handleStartInstantRotation = useCallback(
    (config: Omit<InstantRotationConfig, "active">) => {
      const mode = config.switchMode === "track" ? "track" : "interval";
      setInstantRotation({ ...config, switchMode: mode, active: true });
      setNextSwitchSeconds(mode === "track" ? null : config.intervalMin * 60);
      setTrackSwitchStatus(mode === "track" ? "probing" : null);
      rotationPoolKeyRef.current = "";
      recentSwitchedIdsRef.current = [];
      void fetchAndPlayFromRotation({ ...config, switchMode: mode }, false);
    },
    [fetchAndPlayFromRotation]
  );

  const handleStopInstantRotation = useCallback(() => {
    setInstantRotation((prev) => ({ ...prev, active: false }));
    setNextSwitchSeconds(null);
    setTrackSwitchStatus(null);
    showToast(
      uiLangRef.current === "en"
        ? "Auto-DJ rotation stopped."
        : "Η αυτόματη εναλλαγή σταθμών σταμάτησε."
    );
  }, [showToast]);

  const handleToggleRotationMode = useCallback(() => {
    setInstantRotation((prev) => {
      if (!prev.active) return prev;
      const nextMode: "interval" | "track" = prev.switchMode === "track" ? "interval" : "track";
      const nextInterval = nextMode === "track" ? 4 : prev.intervalMin >= 5 ? prev.intervalMin : 15;
      if (nextMode === "track") {
        setNextSwitchSeconds(null);
        setTrackSwitchStatus(nowPlayingTitle ? "tracking" : "listening");
        if (currentStation) {
          trackDetectorRef.current = createTrackDetectorState(
            currentStation.id,
            Date.now(),
            nowPlayingTitle,
            currentStation.name
          );
        }
        showToast(
          uiLangRef.current === "en"
            ? "Will switch station when this song ends!"
            : "Θα αλλάζει σταθμό μόλις τελειώνει το τραγούδι!"
        );
      } else {
        setTrackSwitchStatus(null);
        setNextSwitchSeconds(nextInterval * 60);
        showToast(
          uiLangRef.current === "en"
            ? `Switched to timer mode (every ${nextInterval} min).`
            : `Αλλαγή σε χρονόμετρο (ανά ${nextInterval} λεπτά).`
        );
      }
      return { ...prev, switchMode: nextMode, intervalMin: nextInterval };
    });
  }, [currentStation, nowPlayingTitle, showToast]);

  const handleTogglePerSong = useCallback(() => {
    const currentlyActive = Boolean(
      perSongEnabled ||
        (instantRotation.active && instantRotation.switchMode === "track") ||
        (activeScheduleBlock &&
          (activeScheduleBlock.switchOnTrackEnd || activeScheduleBlock.rotateEveryMin === -1))
    );

    if (currentlyActive) {
      setPerSongEnabled(false);
      localStorage.setItem("gs75_per_song_enabled", JSON.stringify(false));
      if (instantRotation.active && instantRotation.switchMode === "track") {
        setInstantRotation((prev) => ({ ...prev, active: false }));
      }
      if (
        activeScheduleBlock &&
        (activeScheduleBlock.switchOnTrackEnd || activeScheduleBlock.rotateEveryMin === -1)
      ) {
        setSchedulerEnabled(false);
        setActiveBlockId(null);
      }
      setTrackSwitchStatus(null);
      setNextSwitchSeconds(null);
      showToast(
        uiLangRef.current === "en"
          ? "Per-song station switching disabled."
          : "Η αλλαγή σταθμού ανά τραγούδι απενεργοποιήθηκε."
      );
      return;
    }

    setPerSongEnabled(true);
    localStorage.setItem("gs75_per_song_enabled", JSON.stringify(true));
    if (instantRotation.active && instantRotation.switchMode !== "track") {
      setInstantRotation((prev) => ({ ...prev, switchMode: "track", intervalMin: 4 }));
    }
    setNextSwitchSeconds(null);
    if (currentStation) {
      trackDetectorRef.current = createTrackDetectorState(
        currentStation.id,
        Date.now(),
        nowPlayingTitle,
        currentStation.name
      );
    }
    setTrackSwitchStatus(nowPlayingTitle ? "tracking" : "listening");
    showToast(
      uiLangRef.current === "en"
        ? "1 Song mode ON — switches station when this song ends!"
        : "Ενεργό: 1 τραγούδι ανά σταθμό (αλλαγή μόλις τελειώσει)!"
    );
  }, [
    perSongEnabled,
    instantRotation.active,
    instantRotation.switchMode,
    activeScheduleBlock,
    currentStation,
    nowPlayingTitle,
    showToast,
  ]);

  const handleSkipRotationNow = useCallback(() => {
    if (instantRotation.active) {
      if (instantRotation.switchMode !== "track") {
        setNextSwitchSeconds(instantRotation.intervalMin * 60);
      }
      void fetchAndPlayFromRotation(instantRotation, true);
    } else if (schedulerEnabled && activeBlockId) {
      const blk = programBlocks.find((b) => b.id === activeBlockId);
      if (blk) {
        const isTrack = Boolean(blk.switchOnTrackEnd || blk.rotateEveryMin === -1);
        if (!isTrack && blk.rotateEveryMin > 0) setNextSwitchSeconds(blk.rotateEveryMin * 60);
        void fetchAndPlayFromRotation(
          {
            label: blk.title,
            genre: blk.genre,
            countryCode: blk.countryCode,
            switchMode: isTrack ? "track" : "interval",
          },
          true
        );
      }
    }
  }, [instantRotation, schedulerEnabled, activeBlockId, programBlocks, fetchAndPlayFromRotation]);

  // Countdown tick for interval rotation OR no-metadata fallback in track-switch mode
  useEffect(() => {
    const activeBlock =
      schedulerEnabled && !instantRotation.active
        ? programBlocks.find((b) => b.id === activeBlockId && b.enabled && b.rotateEveryMin > 0)
        : null;

    const shouldTick =
      (instantRotation.active && instantRotation.switchMode !== "track") ||
      Boolean(activeBlock) ||
      (isTrackSwitchActive && trackSwitchStatus === "fallback");

    if (!shouldTick) return;

    const timer = window.setInterval(() => {
      setNextSwitchSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (instantRotation.active) {
            void fetchAndPlayFromRotation(instantRotation, true);
            return instantRotation.switchMode === "track"
              ? null
              : instantRotation.intervalMin * 60;
          }
          if (activeScheduleBlock && isTrackSwitchActive) {
            void fetchAndPlayFromRotation(
              {
                label: activeScheduleBlock.title,
                genre: activeScheduleBlock.genre,
                countryCode: activeScheduleBlock.countryCode,
                switchMode: "track",
              },
              true
            );
            return null;
          }
          if (activeBlock) {
            void fetchAndPlayFromRotation(
              {
                label: activeBlock.title,
                genre: activeBlock.genre,
                countryCode: activeBlock.countryCode,
                switchMode: "interval",
              },
              true
            );
            return activeBlock.rotateEveryMin * 60;
          }
          if (perSongEnabled && isTrackSwitchActive) {
            triggerSongEndAdvanceRef.current?.();
            return null;
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    instantRotation,
    schedulerEnabled,
    activeBlockId,
    programBlocks,
    fetchAndPlayFromRotation,
    isTrackSwitchActive,
    trackSwitchStatus,
    activeScheduleBlock,
    perSongEnabled,
  ]);

  // Daily Timed Schedule Watcher (runs every 10s when schedulerEnabled && !instantRotation.active)
  useEffect(() => {
    if (!schedulerEnabled || instantRotation.active) {
      if (!schedulerEnabled) setActiveBlockId(null);
      return;
    }

    const checkSchedule = () => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const matched = programBlocks.find(
        (b) => b.enabled && isTimeInBlock(nowMin, b.startTime, b.endTime)
      );

      if (!matched) {
        setActiveBlockId(null);
        setNextSwitchSeconds(null);
        setTrackSwitchStatus(null);
        return;
      }

      if (matched.id !== activeBlockId) {
        const isTrack = Boolean(matched.switchOnTrackEnd || matched.rotateEveryMin === -1);
        setActiveBlockId(matched.id);
        rotationPoolKeyRef.current = "";
        setNextSwitchSeconds(
          isTrack ? null : matched.rotateEveryMin > 0 ? matched.rotateEveryMin * 60 : null
        );
        setTrackSwitchStatus(isTrack ? "listening" : null);
        void fetchAndPlayFromRotation(
          {
            label: matched.title,
            genre: matched.genre,
            countryCode: matched.countryCode,
            switchMode: isTrack ? "track" : "interval",
          },
          false
        );
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 10000);
    return () => window.clearInterval(timer);
  }, [schedulerEnabled, instantRotation.active, programBlocks, activeBlockId, fetchAndPlayFromRotation]);

  // Program banner displayed neatly on the analog tuning dial
  const programBanner = useMemo(() => {
    if (instantRotation.active) {
      const modeTxt =
        instantRotation.switchMode === "track"
          ? uiLang === "en"
            ? " · Per song"
            : " · Ανά τραγούδι"
          : nextSwitchSeconds !== null
            ? ` (${formatDuration(nextSwitchSeconds)})`
            : "";
      const cleanLabel =
        uiLang === "en"
          ? instantRotation.label.replace("Όλος ο κόσμος", "Worldwide")
          : instantRotation.label.replace("Worldwide", "Όλος ο κόσμος");
      return uiLang === "en"
        ? `Flow: ${cleanLabel}${modeTxt}`
        : `Ροή: ${cleanLabel}${modeTxt}`;
    }
    if (schedulerEnabled && activeBlockId) {
      const blk = programBlocks.find((b) => b.id === activeBlockId);
      if (blk) {
        const isTrack = Boolean(blk.switchOnTrackEnd || blk.rotateEveryMin === -1);
        const modeTxt = isTrack
          ? uiLang === "en"
            ? " · Per song"
            : " · Ανά τραγούδι"
          : nextSwitchSeconds !== null
            ? ` (${formatDuration(nextSwitchSeconds)})`
            : "";
        const title = uiLang === "en" ? DEFAULT_BLOCK_TITLE_EN[blk.id] || blk.title : blk.title;
        return uiLang === "en" ? `Schedule: ${title}${modeTxt}` : `Πρόγραμμα: ${title}${modeTxt}`;
      }
    }
    if (perSongEnabled) {
      return uiLang === "en" ? "Auto-Switch · 1 Song / Station" : "Αυτόματη εναλλαγή · 1 Τραγούδι / Σταθμό";
    }
    return null;
  }, [instantRotation, schedulerEnabled, activeBlockId, programBlocks, nextSwitchSeconds, perSongEnabled, uiLang]);

  // Filtered favorites list
  const favoriteList = useMemo(() => {
    const all = Object.values(favorites).sort((a, b) => b.savedAt - a.savedAt);
    if (selectedFavCategory === "all") return all;
    return all.filter((f) => f.categoryId === selectedFavCategory);
  }, [favorites, selectedFavCategory]);

  const activeCountryLabel =
    selectedCountry === "ALL"
      ? t.allCountries
      : getLocalizedCountryName(
          selectedCountry,
          uiLang,
          countries.find((c) => c.code === selectedCountry)?.name
        );

  const activeGenreLabel =
    selectedGenre === "all"
      ? t.allGenres
      : uiLang === "en"
        ? GENRE_LABEL_EN[selectedGenre] ||
          CURATED_GENRES.find((g) => g.tag === selectedGenre)?.label ||
          selectedGenre
        : CURATED_GENRES.find((g) => g.tag === selectedGenre)?.label || selectedGenre;

  // Voice Command Execution (Greek & English)
  const executeVoiceCommandRef = useRef<(rawText: string) => void>(() => {});

  const voice = useVoiceRecognition({
    lang: voiceLang,
    onStartListening: () => {
      // Temporarily pause live radio so the phone mic hears the user clearly
      if (isPlaying && audioRef.current) {
        wasPlayingBeforeVoiceRef.current = true;
        audioRef.current.pause();
      } else {
        wasPlayingBeforeVoiceRef.current = false;
      }
    },
    onFinalTranscript: (transcript) => {
      executeVoiceCommandRef.current(transcript);
    },
  });

  const handleVoiceStationSearch = useCallback(
    async (spec: { countryCode?: string; genre?: string; query?: string; label: string; isEn: boolean }) => {
      const nextCountry = spec.countryCode || "ALL";
      const nextGenre = spec.genre || "all";
      const nextQuery = spec.query || "";

      setSelectedCountry(nextCountry);
      setSelectedGenre(nextGenre);
      setSearchQuery(nextQuery);
      setActiveTab("discover");

      try {
        const params = new URLSearchParams();
        if (nextQuery) params.set("q", nextQuery);
        if (nextCountry !== "ALL") params.set("countryCode", nextCountry);
        if (nextGenre !== "all") params.set("tag", nextGenre);
        params.set("order", "votes");
        params.set("limit", "48");

        const res = await fetch(`/api/stations?${params.toString()}`);
        if (!res.ok) throw new Error("fetch failed");
        const data = (await res.json()) as { stations?: Station[] };
        const matched = data.stations || [];
        if (matched.length > 0) {
          setStations(matched);
          const playable = matched.find((s) => !s.hls) || matched[0];
          playStation(playable, matched);
          const msg = spec.isEn
            ? `Tuned to ${playable.name}`
            : `Συντονισμός σε: ${playable.name}`;
          setVoiceFeedback(msg);
          showToast(msg);
        } else {
          // Fallback seamlessly to AI search when strict filter returns 0 hits
          void handleAiSearch(spec.label, true);
        }
      } catch {
        const errMsg = spec.isEn
          ? "Could not load stations right now."
          : "Αδυναμία φόρτωσης σταθμών αυτή τη στιγμή.";
        setVoiceFeedback(errMsg);
        showToast(errMsg);
      }
    },
    [playStation, showToast]
  );

  const handleExecuteVoiceCommand = useCallback(
    (rawText: string) => {
      const cmd = parseVoiceCommand(rawText, voiceLang);
      const isEn = cmd.detectedLang === "en";
      const resumeIfNeeded = () => {
        if (wasPlayingBeforeVoiceRef.current && audioRef.current) {
          wasPlayingBeforeVoiceRef.current = false;
          engineRef.current?.resume();
          void audioRef.current.play().catch(() => {});
        }
      };

      voice.setInterimTranscript(rawText);
      voice.setError(null);
      setVoiceFeedback(cmd.displayLabel);

      switch (cmd.action) {
        case "pause":
          wasPlayingBeforeVoiceRef.current = false;
          audioRef.current?.pause();
          if (isRecording) stopRecording();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "play":
          wasPlayingBeforeVoiceRef.current = false;
          if (!isPlaying) handlePlayPause();
          else audioRef.current?.play().catch(() => {});
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "next":
          wasPlayingBeforeVoiceRef.current = false;
          handleNext();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "prev":
          wasPlayingBeforeVoiceRef.current = false;
          handlePrev();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "mute":
          setMuted(true);
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "unmute":
          setMuted(false);
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "volume_up":
          setMuted(false);
          setVolume((v) => Math.min(1, Number((v + 0.15).toFixed(2))));
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "volume_down":
          setMuted(false);
          setVolume((v) => Math.max(0.05, Number((v - 0.15).toFixed(2))));
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "set_volume":
          if (typeof cmd.volume === "number") {
            setMuted(cmd.volume === 0);
            setVolume(cmd.volume);
          }
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "random":
          wasPlayingBeforeVoiceRef.current = false;
          void handleRandomJump();
          setShowVoicePanel(false);
          break;
        case "record_start":
          resumeIfNeeded();
          if (!isRecording) handleToggleRecord();
          setShowVoicePanel(false);
          break;
        case "record_stop":
          if (isRecording) stopRecording();
          resumeIfNeeded();
          setShowVoicePanel(false);
          break;
        case "navigate":
          if (cmd.tab) setActiveTab(cmd.tab);
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "clear_filters":
          setSearchQuery("");
          setSelectedGenre("all");
          setSelectedCountry("ALL");
          setActiveTab("discover");
          resumeIfNeeded();
          showToast(cmd.displayLabel);
          setShowVoicePanel(false);
          break;
        case "search_stations":
          wasPlayingBeforeVoiceRef.current = false;
          setShowVoicePanel(false);
          void handleVoiceStationSearch({
            countryCode: cmd.countryCode,
            genre: cmd.genre,
            query: cmd.searchQuery,
            label: rawText,
            isEn,
          });
          break;
        case "ai_search":
          wasPlayingBeforeVoiceRef.current = false;
          setShowVoicePanel(false);
          showToast(cmd.displayLabel);
          void handleAiSearch(cmd.searchQuery || rawText, true);
          break;
      }
    },
    [
      voiceLang,
      voice,
      isRecording,
      stopRecording,
      isPlaying,
      handlePlayPause,
      handleNext,
      handlePrev,
      showToast,
      handleVoiceStationSearch,
    ]
  );

  executeVoiceCommandRef.current = handleExecuteVoiceCommand;

  const handleOpenVoice = useCallback(
    (autoStart = true, langOverride?: VoiceLang) => {
      const targetLang = langOverride || voiceLang;
      if (langOverride) setVoiceLang(langOverride);
      setVoiceFeedback(null);
      voice.setError(null);
      voice.setInterimTranscript("");
      setShowVoicePanel(true);
      if (autoStart) {
        voice.start(targetLang);
      }
    },
    [voiceLang, voice]
  );

  const handleCloseVoice = useCallback(() => {
    voice.stop(true);
    setShowVoicePanel(false);
    if (wasPlayingBeforeVoiceRef.current && audioRef.current) {
      wasPlayingBeforeVoiceRef.current = false;
      engineRef.current?.resume();
      void audioRef.current.play().catch(() => {});
    }
  }, [voice]);

  const handleChangeVoiceLang = useCallback(
    (nextLang: VoiceLang) => {
      setVoiceLang(nextLang);
      voice.setError(null);
      if (voice.isListening) {
        voice.start(nextLang);
      }
    },
    [voice]
  );

  const handleToggleVoiceListening = useCallback(() => {
    if (voice.isListening) {
      voice.stop(false);
    } else {
      setVoiceFeedback(null);
      voice.start(voiceLang);
    }
  }, [voice, voiceLang]);

  // Keyboard shortcut 'V' for Voice Command
  useEffect(() => {
    const onVoiceKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key.toLowerCase() === "v" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        handleOpenVoice(true);
      }
    };
    window.addEventListener("keydown", onVoiceKey);
    return () => window.removeEventListener("keydown", onVoiceKey);
  }, [handleOpenVoice]);

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Hidden Master Live Audio Element */}
      <audio ref={audioRef} preload="none" playsInline />

      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-30 bg-[var(--canvas)]/92 backdrop-blur-md border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 lg:gap-4 xl:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("discover")}
            className="font-display text-lg sm:text-xl xl:text-2xl font-bold tracking-wide text-[var(--ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Global Spirit 75
          </button>

          {/* Zone 2: Primary Navigation Links */}
          <nav className="hidden lg:flex items-center gap-3 xl:gap-5 text-xs xl:text-sm font-medium text-[var(--ink-muted)]">
            {[
              { id: "discover" as ActiveTab, label: t.navDiscover },
              { id: "ai" as ActiveTab, label: t.navAi },
              { id: "program" as ActiveTab, label: t.navProgram },
              { id: "genres" as ActiveTab, label: t.navGenres },
              { id: "favorites" as ActiveTab, label: `${t.navFavorites} (${Object.keys(favorites).length})` },
              { id: "recordings" as ActiveTab, label: `${t.navRecordings} (${recordings.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? "text-[var(--ink)] border-[var(--accent)]"
                    : "border-transparent hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Language Switcher + Share + Voice + Random Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Prominent Auto-Detected EL / EN Switcher */}
            <div
              role="group"
              aria-label={t.langGroupLabel}
              className="flex items-center p-0.5 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border-strong)] shrink-0"
            >
              <button
                type="button"
                onClick={() => handleSetUiLang("el", true)}
                aria-pressed={uiLang === "el"}
                title="Ελληνικά"
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  uiLang === "el"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                EL
              </button>
              <button
                type="button"
                onClick={() => handleSetUiLang("en", true)}
                aria-pressed={uiLang === "en"}
                title="English"
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  uiLang === "en"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleShareApp()}
              aria-label={t.shareLabel}
              title={t.shareLabel}
              className="hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] transition-colors shrink-0 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenVoice(true)}
              aria-label={uiLang === "en" ? "Voice command (EN / EL)" : "Φωνητική εντολή (EL / EN)"}
              title={uiLang === "en" ? "Voice Command (V)" : "Φωνητική Εντολή (V)"}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4 text-[var(--accent)]" />
              <span className="hidden xl:inline">{t.voice}</span>
            </button>

            <button
              type="button"
              onClick={handleRandomJump}
              aria-label={t.randomJump}
              title={t.randomJump}
              className="inline-flex items-center gap-1.5 sm:gap-2 h-9 px-2.5 xl:px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs sm:text-sm font-semibold hover:bg-[var(--accent-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span className="hidden xl:inline">{t.randomJump}</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Tab Strip */}
        <nav className="lg:hidden flex items-center gap-1 overflow-x-auto retro-scroll px-4 pb-2.5 text-xs font-medium">
          {[
            { id: "discover" as ActiveTab, label: t.navDiscover },
            { id: "ai" as ActiveTab, label: t.navAiShort },
            { id: "program" as ActiveTab, label: t.navProgram },
            { id: "genres" as ActiveTab, label: t.navGenres },
            { id: "favorites" as ActiveTab, label: t.navFavorites },
            { id: "recordings" as ActiveTab, label: t.navRecordings },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 sm:pb-12 space-y-6 sm:space-y-8">
        {/* Immediate Mobile-First Bilingual Voice Entry Strip */}
        <div className="md:hidden rounded-xl bg-[var(--canvas-elevated)] border border-[var(--accent)]/40 p-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleOpenVoice(true)}
            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
          >
            <span className="w-11 h-11 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shrink-0 shadow-md">
              <Mic className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                {voiceLang === "en-US" ? "Tap & speak a station" : "Πάτα & πες σταθμό ή είδος"}
              </span>
              <span className="block text-xs text-[var(--ink-muted)] truncate">
                {voiceLang === "en-US"
                  ? "e.g. \"Jazz from Tokyo\" · \"Greek\""
                  : "π.χ. «Jazz από Ιαπωνία» · «Ροκ»"}
              </span>
            </span>
          </button>
          <div
            className="flex items-center p-0.5 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)] shrink-0"
            role="group"
            aria-label={uiLang === "en" ? "Voice language selection" : "Επιλογή γλώσσας φωνής"}
          >
            <button
              type="button"
              onClick={() => handleChangeVoiceLang("el-GR")}
              className={`min-w-[34px] px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                voiceLang === "el-GR"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              EL
            </button>
            <button
              type="button"
              onClick={() => handleChangeVoiceLang("en-US")}
              className={`min-w-[34px] px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                voiceLang === "en-US"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Centerpiece Tactile Retro Receiver Deck */}
        <div ref={receiverWrapperRef} className={isReceiverDocked ? "hidden" : "scroll-mt-20"}>
          <ReceiverDeck
          station={currentStation}
          nowPlayingTitle={nowPlayingTitle}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          streamError={streamError}
          isDirectFallback={isDirectFallback}
          volume={volume}
          muted={muted}
          levels={levels}
          isRecording={isRecording}
          recordingSeconds={recordingSeconds}
          isFavorite={Boolean(currentStation && favorites[currentStation.id])}
          favoriteCategoryId={
            currentStation ? favorites[currentStation.id]?.categoryId : undefined
          }
          categories={categories}
          skin={skin}
          band={band}
          queueStations={playQueue.length ? playQueue : stations}
          programBanner={programBanner}
          lang={uiLang}
          onChangeBand={(nextBand) => {
            setBand(nextBand);
            const bandName =
              uiLang === "en"
                ? BAND_EN[nextBand]?.fullName || BAND_SPECS[nextBand].fullNameGreek
                : BAND_SPECS[nextBand].fullNameGreek;
            showToast(uiLang === "en" ? `Band: ${bandName}` : `Μπάντα: ${bandName}`);
          }}
          onTuneStation={(s) => playStation(s, playQueue.length ? playQueue : stations)}
          eqGains={eqGains}
          activeEqPresetId={activeEqPresetId}
          sleepSecondsLeft={sleepSecondsLeft}
          onChangeSkin={setSkin}
          onPlayPause={handlePlayPause}
          onPrev={handlePrev}
          onNext={handleNext}
          onVolumeChange={(v) => {
            setMuted(false);
            setVolume(v);
          }}
          onToggleMute={() => setMuted((prev) => !prev)}
          onToggleRecord={handleToggleRecord}
          onToggleFavorite={handleToggleFavorite}
          onChangeEqGain={handleChangeEqGain}
          onApplyEqPreset={handleApplyEqPreset}
          onSetSleepTimer={(mins) => {
            if (mins === null) {
              setSleepSecondsLeft(null);
              showToast(
                uiLang === "en" ? "Sleep timer cancelled." : "Ο χρονοδιακόπτης ακυρώθηκε."
              );
            } else {
              setSleepSecondsLeft(mins * 60);
              showToast(
                uiLang === "en"
                  ? `Music will stop in ${mins} min.`
                  : `Η μουσική θα σταματήσει σε ${mins} λεπτά.`
              );
            }
          }}
          onStop={handleStop}
          onMinimize={handleMinimizeToMiniPlayer}
          canUsePip={canUsePip}
          isPipOpen={isPipOpen}
          onTogglePip={() => void handleTogglePip()}
          lastSavedRecording={lastSavedRecording}
          onDownloadLastRecording={(rec) => {
            triggerRecordingDownload(rec);
            showToast(
              uiLang === "en"
                ? "Download started."
                : "Ξεκίνησε η λήψη του αρχείου."
            );
          }}
          onOpenRecordingsArchive={() => {
            setActiveTab("recordings");
            setLastSavedRecording(null);
          }}
          onDismissLastRecording={() => setLastSavedRecording(null)}
          perSongEnabled={isTrackSwitchActive}
          onTogglePerSong={handleTogglePerSong}
        />
        </div>

        {/* Retro VFD AI Auto-Translator Subtitle Ticker Bar (Directly beneath Receiver Deck) */}
        <SubtitleTickerBar
          text={subtitleDisplay.text}
          isWelcome={subtitleDisplay.isWelcome}
          isLiveSpeech={subtitleDisplay.isLiveSpeech}
          isTranslating={isTranslatingTitle}
          liveSubtitlesEnabled={liveSubtitlesEnabled}
          isListeningSpeech={isListeningSpeech}
          canCaptureSpeech={!isDirectFallback}
          isPlaying={isPlaying}
          targetLang={subtitleLang}
          rawTrackTitle={
            nowPlayingTitle && isMeaningfulTrackTitle(nowPlayingTitle, currentStation?.name)
              ? nowPlayingTitle
              : null
          }
          onChangeTargetLang={handleChangeSubtitleLang}
          onToggleLiveSubtitles={handleToggleLiveSubtitles}
          lang={uiLang}
        />

        {/* Real-Time Persistent Visitor & Country Counter */}
        <VisitorCounterBar lang={uiLang} onCountryDetected={handleCountryDetected} />

        {/* Dynamic Toast Notification */}
        {toast && (
          <div
            className={`fixed ${
              showMiniPlayer
                ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))]"
                : "bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
            } right-4 sm:right-5 z-50 max-w-xs sm:max-w-sm rounded-lg bg-[var(--canvas-elevated)] border border-[var(--accent)] text-[var(--ink)] px-4 py-3 text-sm shadow-2xl flex items-center gap-3`}
          >
            <span className="flex-1">{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[var(--ink-subtle)] hover:text-[var(--ink)] cursor-pointer"
              aria-label={uiLang === "en" ? "Close notification" : "Κλείσιμο ειδοποίησης"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: DISCOVER */}
        {activeTab === "discover" && (
          <div className="space-y-8">
            {/* Compact Editorial AI Invitation Strip */}
            <div className="relative rounded-xl overflow-hidden border border-[var(--border)] grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[var(--canvas-elevated)]">
              <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-center">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink)] [text-wrap:balance]">
                  {t.heroTitle}
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-muted)] max-w-xl leading-relaxed">
                  {t.heroBody}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {t.heroPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleAiSearch(prompt)}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setActiveTab("ai")}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-strong)] transition-colors cursor-pointer"
                  >
                    {t.openAiGuide}
                  </button>
                </div>
              </div>
              <div className="hidden lg:block lg:col-span-5 relative min-h-[200px]">
                <img
                  src={HERO_BANNER_IMAGE}
                  alt={uiLang === "en" ? "Retro hi-fi radio receiver" : "Ρετρό ραδιοφωνικός δέκτης hi-fi"}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[var(--canvas-elevated)] via-[var(--canvas-elevated)]/25 to-transparent"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <section className="space-y-3.5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <h2 className="font-display text-xl font-semibold text-[var(--ink)]">
                      {t.liveStations}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {activeCountryLabel} · {activeGenreLabel} ·{" "}
                      <span className="font-mono tabular-nums">{stations.length}</span> {t.results}
                    </p>
                  </div>
                  {lastCatalogSync && (
                    <span className="text-[11px] font-mono text-[var(--ink-subtle)] whitespace-nowrap">
                      {t.updatedAt} {lastCatalogSync}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Search input with inline voice trigger */}
                  <div className="relative flex-1 min-w-[210px] sm:max-w-xs">
                    <Search className="w-4 h-4 text-[var(--ink-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full h-10 pl-9 pr-16 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--ink)] cursor-pointer"
                          aria-label={uiLang === "en" ? "Clear search" : "Καθαρισμός αναζήτησης"}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenVoice(true)}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--accent)] hover:bg-[var(--accent)]/15 cursor-pointer"
                        aria-label={uiLang === "en" ? "Voice station search" : "Φωνητική αναζήτηση σταθμού"}
                        title={uiLang === "en" ? "Voice search (EL / EN)" : "Φωνητική αναζήτηση (EL / EN)"}
                      >
                        <Mic className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Country Dropdown */}
                  <select
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    aria-label={uiLang === "en" ? "Select country" : "Επιλογή χώρας"}
                    className="h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="ALL">{t.allCountries}</option>
                    {FEATURED_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {getCountryFlag(c.code)} {getLocalizedCountryName(c.code, uiLang, c.label)}
                      </option>
                    ))}
                    {countries
                      .filter((c) => !FEATURED_COUNTRIES.some((f) => f.code === c.code))
                      .map((c) => (
                        <option key={c.code} value={c.code}>
                          {getCountryFlag(c.code)} {getLocalizedCountryName(c.code, uiLang, c.name)} ({c.stationCount})
                        </option>
                      ))}
                  </select>

                  {/* Sort Order */}
                  <select
                    value={sortOrder}
                    onChange={(e) =>
                      setSortOrder(
                        e.target.value as
                          | "votes"
                          | "clicktrend"
                          | "clickcount"
                          | "changetimestamp"
                          | "bitrate"
                          | "name"
                      )
                    }
                    aria-label={uiLang === "en" ? "Sort order" : "Ταξινόμηση"}
                    className="h-10 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="votes">{t.sortVotes}</option>
                    <option value="clicktrend">{t.sortTrending}</option>
                    <option value="clickcount">{t.sortClicks}</option>
                    <option value="changetimestamp">{t.sortNewest}</option>
                    <option value="bitrate">{t.sortBitrate}</option>
                    <option value="name">{t.sortName}</option>
                  </select>

                  {/* Refresh Live Catalog */}
                  <button
                    type="button"
                    onClick={() => void handleRefreshCatalog()}
                    disabled={isRefreshingCatalog}
                    title={t.refresh}
                    aria-label={t.refresh}
                    className="h-10 px-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isRefreshingCatalog ? "animate-spin" : ""}`}
                    />
                    <span className="hidden sm:inline">{t.refresh}</span>
                  </button>

                  {/* Add Custom Station */}
                  <button
                    type="button"
                    onClick={() => setShowAddStationModal(true)}
                    className="h-10 px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {t.addUrl}
                  </button>
                </div>
              </div>

              {/* Genre Quick Filter Strip */}
              <GenreFilterStrip
                selectedGenre={selectedGenre}
                onSelectGenre={setSelectedGenre}
                lang={uiLang}
              />

              {/* Stations Grid */}
              {catalogError && (
                <div className="rounded-lg bg-[var(--record)]/12 border border-[var(--record)]/35 px-4 py-3 text-sm text-[var(--ink)] flex items-center justify-between gap-3">
                  <span>{catalogError}</span>
                  <button
                    type="button"
                    onClick={() => void loadStations()}
                    className="px-3 py-1 rounded bg-[var(--surface)] text-xs font-semibold cursor-pointer"
                  >
                    {uiLang === "en" ? "Retry" : "Επανάληψη"}
                  </button>
                </div>
              )}

              {isLoadingStations ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-[74px] rounded-lg bg-[var(--surface)] border border-[var(--border)] animate-pulse"
                    />
                  ))}
                </div>
              ) : stations.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {stations.map((st) => {
                    const fav = favorites[st.id];
                    return (
                      <StationCard
                        key={st.id}
                        station={st}
                        isCurrent={currentStation?.id === st.id}
                        isPlaying={isPlaying}
                        isFavorite={Boolean(fav)}
                        favoriteCategoryId={fav?.categoryId}
                        categories={categories}
                        lang={uiLang}
                        onPlay={(s) => playStation(s, stations)}
                        onToggleFavorite={handleToggleFavorite}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-10 text-center">
                  <p className="text-sm text-[var(--ink-muted)]">{t.noStationsFound}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedGenre("all");
                      setSelectedCountry("ALL");
                    }}
                    className="mt-3 px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer"
                  >
                    {t.clearFilters}
                  </button>
                </div>
              )}
            </section>

            {/* Recently Played Strip */}
            {recentlyPlayed.length > 0 && (
              <section className="pt-4 border-t border-[var(--border)] space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[var(--accent)]" />
                  <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                    {t.recentlyPlayed}
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {recentlyPlayed.slice(0, 6).map((st) => {
                    const fav = favorites[st.id];
                    return (
                      <StationCard
                        key={`recent-${st.id}`}
                        station={st}
                        isCurrent={currentStation?.id === st.id}
                        isPlaying={isPlaying}
                        isFavorite={Boolean(fav)}
                        favoriteCategoryId={fav?.categoryId}
                        categories={categories}
                        lang={uiLang}
                        onPlay={(s) => playStation(s, recentlyPlayed)}
                        onToggleFavorite={handleToggleFavorite}
                      />
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: AI RADIO CONCIERGE */}
        {activeTab === "ai" && (
          <AiRadioConcierge
            currentStation={currentStation}
            isPlaying={isPlaying}
            favoritesMap={favorites}
            categories={categories}
            result={aiResult}
            isLoading={aiLoading}
            error={aiError}
            savedSearches={savedAiSearches}
            lang={uiLang}
            onSearch={(q) => void handleAiSearch(q)}
            onPlayStation={playStation}
            onStartProgram={startProgramFromAiResult}
            onToggleSaveSearch={handleToggleSaveAiSearch}
            onPlaySavedSearch={handlePlaySavedAiSearch}
            onOpenSavedSearch={handleOpenSavedAiSearch}
            onDeleteSavedSearch={handleDeleteSavedAiSearch}
            onToggleFavorite={handleToggleFavorite}
            onOpenVoice={() => handleOpenVoice(true)}
          />
        )}

        {/* TAB 2.5: PROGRAM SCHEDULER & AUTO-DJ ROTATION */}
        {activeTab === "program" && (
          <ProgramScheduler
            blocks={programBlocks}
            schedulerEnabled={schedulerEnabled}
            instantRotation={instantRotation}
            nextSwitchSeconds={nextSwitchSeconds}
            activeBlockId={activeBlockId}
            favorites={favorites}
            categories={categories}
            trackSwitchStatus={trackSwitchStatus}
            lang={uiLang}
            onToggleScheduler={() => {
              setSchedulerEnabled((prev) => {
                const next = !prev;
                if (next) {
                  setInstantRotation((r) => ({ ...r, active: false }));
                  showToast(
                    uiLang === "en"
                      ? "Daily schedule enabled!"
                      : "Το ημερήσιο πρόγραμμα ενεργοποιήθηκε!"
                  );
                } else {
                  setActiveBlockId(null);
                  setNextSwitchSeconds(null);
                  setTrackSwitchStatus(null);
                  showToast(
                    uiLang === "en"
                      ? "Daily schedule disabled."
                      : "Το ημερήσιο πρόγραμμα απενεργοποιήθηκε."
                  );
                }
                return next;
              });
            }}
            onAddBlock={(block) => {
              const newBlk: ProgramBlock = { ...block, id: `blk-${Date.now()}` };
              setProgramBlocks((prev) => [...prev, newBlk]);
              showToast(
                uiLang === "en"
                  ? `Added slot "${newBlk.title}"`
                  : `Προστέθηκε η ζώνη «${newBlk.title}»`
              );
            }}
            onToggleBlock={(id) => {
              setProgramBlocks((prev) =>
                prev.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b))
              );
            }}
            onDeleteBlock={(id) => {
              setProgramBlocks((prev) => prev.filter((b) => b.id !== id));
              if (activeBlockId === id) setActiveBlockId(null);
              showToast(uiLang === "en" ? "Slot deleted." : "Η ζώνη διαγράφηκε.");
            }}
            onApplyTemplate={(tplBlocks, tplLabel) => {
              setProgramBlocks(
                tplBlocks.map((b, i) => ({ ...b, id: `blk-${Date.now()}-${i}` }))
              );
              setActiveBlockId(null);
              setSchedulerEnabled(true);
              setInstantRotation((r) => ({ ...r, active: false }));
              showToast(
                uiLang === "en"
                  ? `Applied program "${tplLabel}"!`
                  : `Εφαρμόστηκε το πρόγραμμα «${tplLabel}»!`
              );
            }}
            onStartInstantRotation={handleStartInstantRotation}
            onStopInstantRotation={handleStopInstantRotation}
            onSkipRotationNow={handleSkipRotationNow}
            onToggleRotationMode={handleToggleRotationMode}
          />
        )}

        {/* TAB 3: GENRES & COUNTRIES DIRECTORY */}
        {activeTab === "genres" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
                  {t.genresTabTitle}
                </h2>
                <p className="text-sm text-[var(--ink-muted)] mt-0.5">
                  {t.genresTabSubtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRefreshCatalog()}
                  disabled={isRefreshingCatalog}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isRefreshingCatalog ? "animate-spin" : ""}`}
                  />
                  {t.freshData}
                </button>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setBrowseSubTab("genres")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                      browseSubTab === "genres"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Music className="w-3.5 h-3.5" />
                    {t.musicGenres}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrowseSubTab("countries")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                      browseSubTab === "countries"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {t.countries}
                  </button>
                </div>
              </div>
            </div>

            {browseSubTab === "genres" ? (
              <div className="space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {CURATED_GENRES.map((genre) => (
                    <button
                      key={genre.tag}
                      type="button"
                      onClick={() => {
                        setSelectedGenre(genre.tag);
                        setSelectedCountry("ALL");
                        setSearchQuery("");
                        setActiveTab("discover");
                      }}
                      className="group text-left rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] p-5 transition-colors cursor-pointer"
                    >
                      <h3 className="font-display text-xl font-semibold text-[var(--ink)] group-hover:text-[var(--accent-strong)]">
                        {uiLang === "en" ? GENRE_LABEL_EN[genre.tag] || genre.label : genre.label}
                      </h3>
                      <p className="mt-1.5 text-xs text-[var(--ink-muted)] leading-relaxed">
                        {uiLang === "en"
                          ? GENRE_DESC_EN[genre.tag] || genre.description
                          : genre.description}
                      </p>
                    </button>
                  ))}
                </div>

                {/* Live Trending Tags straight from Radio Browser */}
                {liveGenres.length > 0 && (
                  <div className="pt-5 border-t border-[var(--border)] space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                          {t.liveCategoriesTitle}
                        </h3>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          {t.liveCategoriesSubtitle}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--ink-subtle)]">
                        {
                          liveGenres.filter(
                            (lg) => !CURATED_GENRES.some((cg) => cg.tag.toLowerCase() === lg.name)
                          ).length
                        }{" "}
                        {t.extraCategories}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {liveGenres
                        .filter(
                          (lg) => !CURATED_GENRES.some((cg) => cg.tag.toLowerCase() === lg.name)
                        )
                        .slice(0, 60)
                        .map((lg) => (
                          <button
                            key={lg.name}
                            type="button"
                            onClick={() => {
                              setSelectedGenre(lg.name);
                              setSelectedCountry("ALL");
                              setSearchQuery("");
                              setSortOrder("clicktrend");
                              setActiveTab("discover");
                            }}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--accent-strong)] text-xs text-[var(--ink)] transition-colors cursor-pointer"
                          >
                            <span className="capitalize">{lg.name}</span>
                            <span className="font-mono tabular-nums text-[11px] text-[var(--ink-subtle)]">
                              {lg.stationCount.toLocaleString(uiLang === "en" ? "en-US" : "el-GR")}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {FEATURED_COUNTRIES.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setSelectedCountry(c.code);
                        setSelectedGenre("all");
                        setSearchQuery("");
                        setActiveTab("discover");
                      }}
                      className="text-left rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] p-4 transition-colors cursor-pointer"
                    >
                      <div className="text-2xl mb-1.5">{getCountryFlag(c.code)}</div>
                      <div className="font-semibold text-sm text-[var(--ink)]">
                        {getLocalizedCountryName(c.code, uiLang, c.label)}
                      </div>
                      <div className="text-xs text-[var(--ink-subtle)] mt-0.5">
                        {uiLang === "en" ? REGION_EN[c.region] || c.region : c.region}
                      </div>
                    </button>
                  ))}
                </div>

                {countries.length > 0 && (
                  <div className="pt-4 border-t border-[var(--border)] space-y-3">
                    <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                      {t.moreCountries}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                      {countries
                        .filter((c) => !FEATURED_COUNTRIES.some((f) => f.code === c.code))
                        .slice(0, 60)
                        .map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setSelectedCountry(c.code);
                              setSelectedGenre("all");
                              setSearchQuery("");
                              setActiveTab("discover");
                            }}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-xs text-left cursor-pointer"
                          >
                            <span className="truncate text-[var(--ink)]">
                              {getCountryFlag(c.code)}{" "}
                              {getLocalizedCountryName(c.code, uiLang, c.name)}
                            </span>
                            <span className="font-mono tabular-nums text-[var(--ink-subtle)] shrink-0">
                              {c.stationCount}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CATEGORIZED FAVORITES */}
        {activeTab === "favorites" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Categories Sidebar */}
            <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
              <div className="rounded-xl bg-[var(--canvas-elevated)] border border-[var(--border)] p-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                    {uiLang === "en" ? "Folders" : "Φάκελοι"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAddStationModal(true)}
                    className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:text-[var(--accent-strong)] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {uiLang === "en" ? "New station" : "Νέος σταθμός"}
                  </button>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setSelectedFavCategory("all")}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer ${
                      selectedFavCategory === "all"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                        : "text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <span>{uiLang === "en" ? "All favorites" : "Όλα τα αγαπημένα"}</span>
                    <span className="font-mono text-xs tabular-nums">
                      {Object.keys(favorites).length}
                    </span>
                  </button>

                  {categories.map((cat) => {
                    const count = Object.values(favorites).filter(
                      (f) => f.categoryId === cat.id
                    ).length;
                    const displayCatName = getLocalizedCategoryName(cat, uiLang);
                    return (
                      <div key={cat.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedFavCategory(cat.id)}
                          className={`flex-1 flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer min-w-0 ${
                            selectedFavCategory === cat.id
                              ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                              : "text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                          }`}
                        >
                          <span className="truncate">{displayCatName}</span>
                          <span className="font-mono text-xs tabular-nums shrink-0 ml-2">
                            {count}
                          </span>
                        </button>
                        {cat.id !== "general" && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--record)] shrink-0 cursor-pointer"
                            title={uiLang === "en" ? "Delete folder" : "Διαγραφή φακέλου"}
                            aria-label={
                              uiLang === "en"
                                ? `Delete folder ${displayCatName}`
                                : `Διαγραφή φακέλου ${displayCatName}`
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* New Category Form */}
                <form
                  onSubmit={handleAddCategory}
                  className="mt-4 pt-4 border-t border-[var(--border)] flex gap-2"
                >
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder={uiLang === "en" ? "New folder..." : "Νέος φάκελος..."}
                    className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[var(--surface-sunk)] border border-[var(--border)] text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={!newCategoryName.trim()}
                    className="w-9 h-9 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--ink)] flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
                    title={uiLang === "en" ? "Create folder" : "Δημιουργία φακέλου"}
                    aria-label={uiLang === "en" ? "Create folder" : "Δημιουργία φακέλου"}
                  >
                    <FolderPlus className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </aside>

            {/* Favorites Grid */}
            <div className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="flex items-baseline justify-between border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
                  {selectedFavCategory === "all"
                    ? uiLang === "en"
                      ? "All Favorites"
                      : "Όλα τα Αγαπημένα"
                    : (() => {
                        const found = categories.find((c) => c.id === selectedFavCategory);
                        return found
                          ? getLocalizedCategoryName(found, uiLang)
                          : uiLang === "en"
                            ? "Favorites"
                            : "Αγαπημένα";
                      })()}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[var(--ink-subtle)]">
                  {favoriteList.length}{" "}
                  {uiLang === "en"
                    ? favoriteList.length === 1
                      ? "station"
                      : "stations"
                    : "σταθμοί"}
                </span>
              </div>

              {favoriteList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {favoriteList.map((fav) => (
                    <StationCard
                      key={fav.station.id}
                      station={fav.station}
                      isCurrent={currentStation?.id === fav.station.id}
                      isPlaying={isPlaying}
                      isFavorite
                      favoriteCategoryId={fav.categoryId}
                      categories={categories}
                      lang={uiLang}
                      onPlay={(s) =>
                        playStation(
                          s,
                          favoriteList.map((f) => f.station)
                        )
                      }
                      onToggleFavorite={handleToggleFavorite}
                      onDeleteCustom={
                        fav.station.isCustom ? handleDeleteCustomStation : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--canvas-elevated)] px-6 py-14 text-center">
                  <Heart className="w-10 h-10 text-[var(--ink-subtle)] mx-auto mb-3" />
                  <h3 className="font-display text-xl text-[var(--ink)]">
                    {uiLang === "en" ? "This folder is empty" : "Ο φάκελος είναι άδειος"}
                  </h3>
                  <p className="mt-1.5 text-sm text-[var(--ink-muted)] max-w-md mx-auto">
                    {uiLang === "en"
                      ? "Tap the heart icon on any station to save and organize it here."
                      : "Πάτα το εικονίδιο της καρδιάς σε οποιονδήποτε σταθμό για να τον αποθηκεύσεις και να τον οργανώσεις εδώ."}
                  </p>
                </div>
              )}

              {customStations.length > 0 && selectedFavCategory === "all" && (
                <p className="text-xs text-[var(--ink-subtle)] pt-2">
                  {uiLang === "en"
                    ? `Includes ${customStations.length} custom ${customStations.length === 1 ? "station" : "stations"} you added.`
                    : `Περιλαμβάνει ${customStations.length} προσαρμοσμένους σταθμούς που πρόσθεσες εσύ.`}
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: RECORDINGS ARCHIVE */}
        {activeTab === "recordings" && (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
                  {uiLang === "en" ? "Recordings Archive" : "Αρχείο Ηχογραφήσεων"}
                </h2>
                <p className="text-sm text-[var(--ink-muted)] mt-0.5">
                  {uiLang === "en"
                    ? "All recordings are saved locally on your device so you can replay, rename, and download them anytime."
                    : "Όλες οι εκπομπές αποθηκεύονται τοπικά στη συσκευή σου με δυνατότητα ακρόασης, μετονομασίας και λήψης."}
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[var(--ink-subtle)]">
                {recordings.length}{" "}
                {uiLang === "en" ? (recordings.length === 1 ? "file" : "files") : "αρχεία"}
              </span>
            </div>

            <RecordingsArchive
              recordings={recordings}
              lang={uiLang}
              onDelete={(id) => void handleDeleteRecording(id)}
              onRename={(id, title) => void handleRenameRecording(id, title)}
              onStartPlayback={() => {
                if (isPlaying) {
                  userPausedRef.current = true;
                  audioRef.current?.pause();
                  if (isRecording) stopRecording();
                }
              }}
            />
          </div>
        )}
      </main>

      {/* Subtle Footer */}
      <footer
        className={`max-w-7xl mx-auto px-4 sm:px-6 sm:pr-32 py-8 ${
          showMiniPlayer ? "pb-36 sm:pb-28" : "pb-24 sm:pb-10"
        } mt-8 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-subtle)]`}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span>{t.footerBrand}</span>
          <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
          <span className="text-[var(--ink-muted)]">
            Created by <span className="font-semibold text-[var(--accent)] tracking-wide">SpirtoWaves</span>
          </span>
        </div>
        <span>{t.footerShortcuts}</span>
      </footer>

      {/* Persistent Docked Mini-Player Bar (Android & PC) */}
      {showMiniPlayer && currentStation && (
        <MiniPlayerBar
          station={currentStation}
          nowPlayingTitle={nowPlayingTitle}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          isRecording={isRecording}
          canUsePip={canUsePip}
          isPipOpen={isPipOpen}
          onPlayPause={handlePlayPause}
          onStop={handleStop}
          onPrev={handlePrev}
          onNext={handleNext}
          onExpand={handleExpandFromMiniPlayer}
          onTogglePip={() => void handleTogglePip()}
          onClose={handleCloseMiniPlayer}
          lang={uiLang}
        />
      )}

      {/* Floating Mobile-First Voice Command Button (shifts cleanly above Mini-Player) */}
      <button
        type="button"
        onClick={() => handleOpenVoice(true)}
        aria-label={uiLang === "en" ? "Open voice control" : "Άνοιγμα φωνητικής εντολής"}
        title={uiLang === "en" ? "Voice Command (V)" : "Φωνητική Εντολή (V)"}
        className={`fixed right-4 sm:right-5 ${
          showMiniPlayer
            ? "bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
            : "bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
        } z-40 h-14 w-14 sm:w-auto sm:px-4 rounded-full shadow-2xl border border-black/15 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${
          voice.isListening
            ? "bg-[var(--record)] text-white"
            : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-strong)]"
        }`}
      >
        <Mic className="w-6 h-6 sm:w-5 sm:h-5 shrink-0" />
        <span className="hidden sm:inline text-sm font-semibold">
          {t.voice}
        </span>
      </button>

      {/* Bilingual Voice Command Modal / Mobile Bottom Sheet */}
      <VoiceCommandPanel
        isOpen={showVoicePanel}
        isListening={voice.isListening}
        isTranscribing={voice.isTranscribing}
        lang={voiceLang}
        mode={voice.mode}
        interimTranscript={voice.interimTranscript}
        error={voice.error}
        lastFeedback={voiceFeedback}
        onClose={handleCloseVoice}
        onChangeLang={handleChangeVoiceLang}
        onToggleListening={handleToggleVoiceListening}
        onSubmitCommand={handleExecuteVoiceCommand}
      />

      {/* Add Custom Station Modal */}
      {showAddStationModal && (
        <AddStationModal
          categories={categories}
          lang={uiLang}
          onClose={() => setShowAddStationModal(false)}
          onAdd={handleAddCustomStation}
        />
      )}
    </div>
  );
}
