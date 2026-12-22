import { COUNTRY_NAME_GR } from "../data/presets";

export type AppLang = "el" | "en";

export const UI_LANG_STORAGE_KEY = "gs75_ui_lang";

export function detectPreferredLanguage(
  countryCode: string | null | undefined,
  browserLanguages: readonly string[] = []
): AppLang {
  const code = String(countryCode || "").trim().toUpperCase();
  if (code === "GR" || code === "CY") return "el";
  if (/^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "ZZ" && code !== "T1") {
    return "en";
  }

  for (const raw of browserLanguages) {
    const lower = String(raw || "").trim().toLowerCase();
    if (lower.startsWith("el")) return "el";
    if (lower.length >= 2) return "en";
  }
  return "el";
}

export function getBrowserLanguages(): string[] {
  if (typeof navigator === "undefined") return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return [...navigator.languages];
  }
  return navigator.language ? [navigator.language] : [];
}

let displayEl: Intl.DisplayNames | null = null;
let displayEn: Intl.DisplayNames | null = null;
try {
  if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
    displayEl = new Intl.DisplayNames(["el"], { type: "region" });
    displayEn = new Intl.DisplayNames(["en"], { type: "region" });
  }
} catch {
  displayEl = null;
  displayEn = null;
}

export function getLocalizedCountryName(
  countryCode: string,
  lang: AppLang,
  fallbackName?: string
): string {
  const code = String(countryCode || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === "XX" || code === "ZZ") {
    return lang === "en" ? "Other / Unknown" : "Άλλη / Άγνωστη";
  }
  if (lang === "el" && COUNTRY_NAME_GR[code]) {
    return COUNTRY_NAME_GR[code];
  }
  try {
    const localized = (lang === "en" ? displayEn : displayEl)?.of(code);
    if (localized && localized !== code) return localized;
  } catch {
    // ignore unsupported code
  }
  return fallbackName?.trim() || code;
}

export const GENRE_LABEL_EN: Record<string, string> = {
  greek: "Greek",
  jazz: "Jazz",
  rock: "Rock",
  chillout: "Chillout",
  classical: "Classical",
  ambient: "Ambient",
  "80s": "80s",
  "90s": "90s",
  "70s": "70s",
  funk: "Funk & Soul",
  blues: "Blues",
  reggae: "Reggae",
  electronic: "Electronic",
  pop: "Pop",
  latin: "Latin",
  folk: "Folk & World",
  news: "News & Talk",
  soundtrack: "Soundtracks",
  laika: "Laika & Rebetiko",
  indie: "Indie & Alt",
  soul: "Soul & R&B",
  disco: "Disco & Boogie",
  house: "House & Deep",
  lofi: "Lo-Fi & Study",
  metal: "Metal & Hard",
  hiphop: "Hip-Hop & Rap",
  "bossa nova": "Bossa Nova",
  acoustic: "Acoustic",
  meditation: "Meditation",
  sports: "Sports",
};

export const GENRE_DESC_EN: Record<string, string> = {
  greek: "Entechno, laiko, pop & live Greek radio",
  jazz: "Swing, bebop, smooth & late-night vibes",
  rock: "Classic, indie, alternative & blues rock",
  chillout: "Lounge, downtempo & relaxed grooves",
  classical: "Symphonic, piano, opera & baroque",
  ambient: "Atmospheric soundscapes & deep focus",
  "80s": "Synthpop, new wave & golden era hits",
  "90s": "Britpop, grunge, R&B & nostalgia",
  "70s": "Disco, classic rock & soul groove",
  funk: "Motown, groove & brass energy",
  blues: "Delta, Chicago & electric guitar",
  reggae: "Dub, roots & island rhythms",
  electronic: "House, techno, electronica & club",
  pop: "Modern hits & global airplay",
  latin: "Salsa, bossa nova, tango & bolero",
  folk: "Traditional sounds & acoustic voices",
  news: "News, talk radio & interviews",
  soundtrack: "Film music, scores & classics",
  laika: "Authentic Greek laika & rebetiko",
  indie: "Independent scene, dream pop & alt",
  soul: "Neo-soul, R&B, Motown & warm vocals",
  disco: "Golden disco, nu-disco & dance floor",
  house: "Deep house, soulful house & lounge beats",
  lofi: "Mellow beats for study & concentration",
  metal: "Classic metal, hard rock & progressive",
  hiphop: "Old school, boom bap & modern hip-hop",
  "bossa nova": "Brazilian jazz, tropicalia & sunshine",
  acoustic: "Unplugged, guitars & singer-songwriters",
  meditation: "Sleep, spa, nature sounds & calm",
  sports: "Live matches, scores & commentary",
};

export interface UiStrings {
  pageTitle: string;
  navDiscover: string;
  navAi: string;
  navAiShort: string;
  navProgram: string;
  navGenres: string;
  navFavorites: string;
  navRecordings: string;
  voice: string;
  randomJump: string;
  randomShort: string;
  shareLabel: string;
  shareCopied: string;
  langGroupLabel: string;
  heroTitle: string;
  heroBody: string;
  heroPrompts: string[];
  openAiGuide: string;
  liveStations: string;
  results: string;
  updatedAt: string;
  searchPlaceholder: string;
  allCountries: string;
  sortVotes: string;
  sortTrending: string;
  sortClicks: string;
  sortNewest: string;
  sortBitrate: string;
  sortName: string;
  refresh: string;
  freshData: string;
  addUrl: string;
  allGenres: string;
  scrollGenresLeft: string;
  scrollGenresRight: string;
  genresAria: string;
  prevGenres: string;
  nextGenres: string;
  noStationsFound: string;
  clearFilters: string;
  recentlyPlayed: string;
  genresTabTitle: string;
  genresTabSubtitle: string;
  musicGenres: string;
  countries: string;
  liveCategoriesTitle: string;
  liveCategoriesSubtitle: string;
  extraCategories: string;
  moreCountries: string;
  footerBrand: string;
  footerShortcuts: string;
  visitorAria: string;
  onlineNow: string;
  totalVisits: string;
  byCountry: string;
  modalTitle: string;
  modalSubtitle: string;
  closeStats: string;
  activeCountrySingular: string;
  activeCountryPlural: string;
  totalCountrySingular: string;
  totalCountryPlural: string;
  liveNowByCountry: string;
  totalByCountry: string;
  yourCountry: string;
  recordingFirstVisits: string;
  persistenceNote: string;
  catalogRefreshedToast: string;
  langSwitchedToast: string;
}

export const UI_STRINGS: Record<AppLang, UiStrings> = {
  el: {
    pageTitle: "Global Spirit 75 — Ρετρό Online Ραδιόφωνο",
    navDiscover: "Ανακάλυψη",
    navAi: "Πλοηγός AI",
    navAiShort: "AI",
    navProgram: "Πρόγραμμα",
    navGenres: "Είδη & Χώρες",
    navFavorites: "Αγαπημένα",
    navRecordings: "Εγγραφές",
    voice: "Φωνή",
    randomJump: "Τυχαίο Ταξίδι",
    randomShort: "Τυχαίο",
    shareLabel: "Κοινοποίηση",
    shareCopied: "Ο σύνδεσμος αντιγράφηκε! Μπορείς να τον μοιραστείς.",
    langGroupLabel: "Γλώσσα εφαρμογής",
    heroTitle: "Πες μου τι θέλεις να ακούσεις από όλο τον κόσμο",
    heroBody:
      "Ανακάλυψε ζωντανούς σταθμούς γράφοντας φυσικά — χώρα, πόλη, είδος ή διάθεση. Ο έξυπνος πλοηγός θα βρει αληθινές συχνότητες για σένα.",
    heroPrompts: [
      "Jazz από Τόκιο",
      "Ελληνικό έντεχνο από Θεσσαλονίκη",
      "Ambient από Ισλανδία",
      "Reggae από Τζαμάικα",
    ],
    openAiGuide: "Άνοιγμα Πλοηγού AI",
    liveStations: "Ζωντανοί Σταθμοί",
    results: "αποτελέσματα",
    updatedAt: "ενημ.",
    searchPlaceholder: "Αναζήτηση σταθμού...",
    allCountries: "Όλες οι χώρες",
    sortVotes: "Δημοφιλή (Ψήφοι)",
    sortTrending: "Ανερχόμενοι τώρα (Trending)",
    sortClicks: "Περισσότερες ακροάσεις",
    sortNewest: "Νέοι & φρέσκοι σταθμοί",
    sortBitrate: "Καλύτερη ποιότητα (kbps)",
    sortName: "Αλφαβητικά",
    refresh: "Ανανέωση",
    freshData: "Φρέσκα δεδομένα",
    addUrl: "Προσθήκη URL",
    allGenres: "Όλα τα είδη",
    scrollGenresLeft: "Μετακίνηση ειδών αριστερά",
    scrollGenresRight: "Μετακίνηση ειδών δεξιά",
    genresAria: "Φίλτρα ειδών μουσικής",
    prevGenres: "Προηγούμενα είδη",
    nextGenres: "Επόμενα είδη",
    noStationsFound: "Δεν βρέθηκαν σταθμοί με τα τρέχοντα φίλτρα.",
    clearFilters: "Καθαρισμός φίλτρων",
    recentlyPlayed: "Πρόσφατες Ακροάσεις",
    genresTabTitle: "Είδη Μουσικής & Κράτη",
    genresTabSubtitle:
      "Επίλεξε κατηγορία ή χώρα για άμεσο συντονισμό στους κορυφαίους ζωντανούς σταθμούς.",
    musicGenres: "Είδη Μουσικής",
    countries: "Χώρες",
    liveCategoriesTitle: "Ζωντανές Κατηγορίες από τον Παγκόσμιο Κατάλογο",
    liveCategoriesSubtitle:
      "Νέες & δημοφιλείς ετικέτες που ενημερώνονται αυτόματα με βάση τους ενεργούς σταθμούς.",
    extraCategories: "επιπλέον κατηγορίες",
    moreCountries: "Περισσότερες Χώρες",
    footerBrand: "Global Spirit 75 — Διαδικτυακός ρετρό δέκτης ραδιοφώνου",
    footerShortcuts: "Συντομεύσεις: Space Παύση/Play · Βέλη Αλλαγή · V Φωνή · M Σίγαση",
    visitorAria: "Ζωντανά στατιστικά επισκεψιμότητας",
    onlineNow: "online τώρα",
    totalVisits: "συνολικές επισκέψεις",
    byCountry: "Ανά χώρα",
    modalTitle: "Στατιστικά Επισκεψιμότητας",
    modalSubtitle: "Ζωντανή κίνηση & μόνιμο ιστορικό ανά χώρα",
    closeStats: "Κλείσιμο στατιστικών",
    activeCountrySingular: "1 ενεργή χώρα",
    activeCountryPlural: "ενεργές χώρες",
    totalCountrySingular: "1 χώρα συνολικά",
    totalCountryPlural: "χώρες συνολικά",
    liveNowByCountry: "Ζωντανά τώρα ανά χώρα",
    totalByCountry: "Σύνολο επισκέψεων ανά χώρα",
    yourCountry: "Η χώρα σου:",
    recordingFirstVisits: "Καταγράφονται οι πρώτες επισκέψεις ανά χώρα...",
    persistenceNote:
      "Τα συνολικά στατιστικά και η κατανομή ανά χώρα αποθηκεύονται μόνιμα στη βάση δεδομένων και δεν μηδενίζονται σε επανεκκινήσεις. Δεν αποθηκεύονται προσωπικά δεδομένα ή διευθύνσεις IP.",
    catalogRefreshedToast: "Ο κατάλογος ανανεώθηκε με φρέσκους σταθμούς & κατηγορίες.",
    langSwitchedToast: "Η γλώσσα άλλαξε σε Ελληνικά.",
  },
  en: {
    pageTitle: "Global Spirit 75 — Retro Online Radio",
    navDiscover: "Discover",
    navAi: "AI Guide",
    navAiShort: "AI",
    navProgram: "Schedule",
    navGenres: "Genres & Countries",
    navFavorites: "Favorites",
    navRecordings: "Recordings",
    voice: "Voice",
    randomJump: "Random Jump",
    randomShort: "Random",
    shareLabel: "Share",
    shareCopied: "Link copied! Share Global Spirit 75 with friends.",
    langGroupLabel: "App language",
    heroTitle: "Tell me what you want to hear from around the world",
    heroBody:
      "Discover live stations using natural language — country, city, genre, or mood. The smart radio guide finds real live streams for you.",
    heroPrompts: [
      "Jazz from Tokyo",
      "Greek music from Thessaloniki",
      "Ambient from Iceland",
      "Reggae from Jamaica",
    ],
    openAiGuide: "Open AI Guide",
    liveStations: "Live Stations",
    results: "results",
    updatedAt: "upd.",
    searchPlaceholder: "Search station...",
    allCountries: "All countries",
    sortVotes: "Popular (Votes)",
    sortTrending: "Trending now",
    sortClicks: "Most listened",
    sortNewest: "New & fresh stations",
    sortBitrate: "Best quality (kbps)",
    sortName: "Alphabetical",
    refresh: "Refresh",
    freshData: "Fresh data",
    addUrl: "Add URL",
    allGenres: "All genres",
    scrollGenresLeft: "Scroll genres left",
    scrollGenresRight: "Scroll genres right",
    genresAria: "Music genre filters",
    prevGenres: "Previous genres",
    nextGenres: "Next genres",
    noStationsFound: "No stations found with the current filters.",
    clearFilters: "Clear filters",
    recentlyPlayed: "Recently Played",
    genresTabTitle: "Music Genres & Countries",
    genresTabSubtitle:
      "Pick a category or country to tune directly into top live radio stations.",
    musicGenres: "Music Genres",
    countries: "Countries",
    liveCategoriesTitle: "Live Categories from the Global Directory",
    liveCategoriesSubtitle:
      "Fresh & popular tags updated automatically from active stations worldwide.",
    extraCategories: "extra categories",
    moreCountries: "More Countries",
    footerBrand: "Global Spirit 75 — Retro Online Radio Receiver",
    footerShortcuts: "Shortcuts: Space Play/Pause · Arrows Switch · V Voice · M Mute",
    visitorAria: "Live visitor statistics",
    onlineNow: "online now",
    totalVisits: "total visits",
    byCountry: "By country",
    modalTitle: "Visitor Statistics",
    modalSubtitle: "Live traffic & persistent history by country",
    closeStats: "Close statistics",
    activeCountrySingular: "1 active country",
    activeCountryPlural: "active countries",
    totalCountrySingular: "1 country total",
    totalCountryPlural: "countries total",
    liveNowByCountry: "Live now by country",
    totalByCountry: "Total visits by country",
    yourCountry: "Your country:",
    recordingFirstVisits: "Recording the first visits by country...",
    persistenceNote:
      "Total visits and country breakdowns are stored persistently in the database and never reset on restarts. No personal data or IP addresses are stored.",
    catalogRefreshedToast: "Catalog refreshed with fresh stations & categories.",
    langSwitchedToast: "Language switched to English.",
  },
};

export const SKIN_EN: Record<string, { label: string; subtitle: string }> = {
  walnut: { label: "Retro 70s", subtitle: "Walnut & amber" },
  studio: { label: "Night Studio", subtitle: "Deep blue & teal" },
  mint: { label: "Cream 50s", subtitle: "Ivory & mint" },
  burgundy: { label: "Burgundy 75", subtitle: "Velvet wine & gold" },
  olive: { label: "Military SW", subtitle: "Field khaki & brass" },
  copper: { label: "Copper Hi-Fi", subtitle: "Graphite & brushed copper" },
  sunburst: { label: "Sunset 75", subtitle: "Desert sand & terracotta" },
};

export const BAND_EN: Record<string, { fullName: string; description: string }> = {
  FM: {
    fullName: "FM Broadcast (VHF)",
    description: "Classic high-fidelity music & local radio band",
  },
  MW: {
    fullName: "Medium Wave (AM)",
    description: "Classic AM band for talk, news & nostalgic stations",
  },
  SW: {
    fullName: "Shortwave (SW)",
    description: "International broadcasts from distant countries & continents",
  },
  LW: {
    fullName: "Longwave (LW)",
    description: "Classic European, news & historic frequencies",
  },
  DAB: {
    fullName: "Digital Band (DAB+)",
    description: "Digital web radio channels & curated streams",
  },
};

export const EQ_PRESET_EN: Record<string, string> = {
  flat: "Flat",
  warm: "Warm Tube",
  bass: "Deep Bass",
  vocal: "Voice & Talk",
  vinyl: "Vinyl",
  bright: "Crystal Clear",
};

export const FAV_CATEGORY_EN: Record<string, string> = {
  general: "General Favorites",
  greek: "Greek",
  morning: "Morning Coffee",
  night: "Late Night",
  travel: "World Travel",
};

export const REGION_EN: Record<string, string> = {
  Ευρώπη: "Europe",
  Αμερική: "Americas",
  Ασία: "Asia",
  Ωκεανία: "Oceania",
};

export const AI_PROMPT_SUGGESTIONS_EN: string[] = [
  "Find jazz stations from Tokyo",
  "Greek entechno music from Thessaloniki",
  "Play reggae from Jamaica",
  "Relaxing ambient from Iceland",
  "Classic 80s hits from London",
  "Bossa nova and latin from Brazil",
  "Italian radio with vintage hits from Rome",
  "Blues and funk from Chicago or New Orleans",
];

export const DEFAULT_BLOCK_TITLE_EN: Record<string, string> = {
  "blk-morning": "Morning Coffee",
  "blk-work": "Work Jazz",
  "blk-afternoon": "Afternoon Rock",
  "blk-evening": "Sunset Chillout",
  "blk-night": "Night Relaxation",
};

export const PROGRAM_TEMPLATE_EN: Record<string, { title: string; description: string }> = {
  allday: {
    title: "All-Day Journey",
    description: "Greek in the morning, Jazz midday, Rock afternoon, Chillout & Ambient at night.",
  },
  "greek-day": {
    title: "Greek Moments",
    description: "Morning Greek radio, midday folk & acoustic, relaxing ballads at night.",
  },
  "jazz-world": {
    title: "World Jazz & Soul",
    description: "Rotating jazz, funk, soul and blues stations all day long.",
  },
  "retro-decades": {
    title: "Through the Decades",
    description: "70s morning, 80s midday, 90s afternoon, and classical through the night.",
  },
  "rock-world": {
    title: "Global Rock & Metal",
    description: "British rock morning, US classic rock, indie afternoon, hard/metal at night.",
  },
  "electronic-club": {
    title: "House & Electronic",
    description: "Chillout morning, German deep house, French electro, and late ambient.",
  },
  "focus-study": {
    title: "Work & Lo-Fi Focus",
    description: "Acoustic start, lo-fi beats for focus, classical afternoon, meditation night.",
  },
  "latin-tropical": {
    title: "Latin, Bossa & Reggae",
    description: "Brazilian bossa nova, Spanish latin, Jamaican reggae, and Argentina nights.",
  },
  "disco-funk-soul": {
    title: "Disco, Funk & Soul",
    description: "Classic US soul, funk grooves, disco & boogie, and late-night UK R&B.",
  },
  "classical-cinema": {
    title: "Classical & Soundtracks",
    description: "Italian classical, French symphonic, film scores, and orchestral ambient.",
  },
  "hiphop-urban": {
    title: "Hip-Hop & Urban Global",
    description: "Hip-hop from the US, France & UK with mellow chillhop late at night.",
  },
  "europe-tour": {
    title: "Tour of Europe",
    description: "Paris, Rome, London, Madrid, and Reykjavik in one 24-hour radio journey.",
  },
};

export function getLocalizedGenreLabel(
  tag: string,
  lang: AppLang,
  fallbackGreek?: string
): string {
  if (lang === "en") return GENRE_LABEL_EN[tag] || fallbackGreek || tag;
  return fallbackGreek || GENRE_LABEL_EN[tag] || tag;
}

export function getLocalizedCategoryName(
  cat: { id: string; name: string },
  lang: AppLang
): string {
  if (lang === "en" && FAV_CATEGORY_EN[cat.id]) {
    return FAV_CATEGORY_EN[cat.id];
  }
  return cat.name;
}

