import type { EqPreset, FavoriteCategory, ProgramBlock, RadioBand, SkinId } from "../types/radio";

export const HERO_BANNER_IMAGE = "/src/assets/images/retro_radio_hero_1797772316435.jpg";
export const VINYL_COVER_IMAGE = "/src/assets/images/vinyl_studio_cover_1797772314975.jpg";
export const WALNUT_TEXTURE_IMAGE = "/src/assets/images/walnut_cabinet_texture_1797772314450.jpg";

export const SKIN_OPTIONS: Array<{
  id: SkinId;
  label: string;
  subtitle: string;
  swatches: [string, string, string];
}> = [
  {
    id: "walnut",
    label: "Ρετρό 70s",
    subtitle: "Καρυδιά & κεχριμπάρι",
    swatches: ["#16110e", "#28201a", "#f0a42a"],
  },
  {
    id: "studio",
    label: "Νυχτερινό Στούντιο",
    subtitle: "Σκούρο μπλε & τιρκουάζ",
    swatches: ["#0b101b", "#172133", "#2dd4bf"],
  },
  {
    id: "mint",
    label: "Κρεμ 50s",
    subtitle: "Ελεφαντόδοντο & μέντα",
    swatches: ["#ede7d9", "#faf7f0", "#23685a"],
  },
  {
    id: "burgundy",
    label: "Βουργουνδία 75",
    subtitle: "Βελούδινο κρασί & χρυσό",
    swatches: ["#1a0d11", "#311a20", "#e4b45e"],
  },
  {
    id: "olive",
    label: "Στρατιωτικό SW",
    subtitle: "Χακί πεδίου & ορείχαλκος",
    swatches: ["#121712", "#212a21", "#d4a64a"],
  },
  {
    id: "copper",
    label: "Χαλκός Hi-Fi",
    subtitle: "Γραφίτης & σφυρήλατος χαλκός",
    swatches: ["#141416", "#252429", "#dc8252"],
  },
  {
    id: "sunburst",
    label: "Sunset 75",
    subtitle: "Άμμος ερήμου & τερακότα",
    swatches: ["#efe1c9", "#fbf5ea", "#c9581e"],
  },
];

export const DEFAULT_FAVORITE_CATEGORIES: FavoriteCategory[] = [
  { id: "general", name: "Γενικά Αγαπημένα" },
  { id: "greek", name: "Ελληνικά" },
  { id: "morning", name: "Πρωινός Καφές" },
  { id: "night", name: "Βραδινές Ακροάσεις" },
  { id: "travel", name: "Ταξίδια Κόσμου" },
];

export const CURATED_GENRES: Array<{ tag: string; label: string; description: string }> = [
  { tag: "greek", label: "Ελληνικά", description: "Έντεχνο, λαϊκό, ποπ & ραδιόφωνο Ελλάδας" },
  { tag: "jazz", label: "Jazz", description: "Swing, bebop, smooth & late-night" },
  { tag: "rock", label: "Rock", description: "Classic, indie, alternative & blues rock" },
  { tag: "chillout", label: "Chillout", description: "Lounge, downtempo & χαλαρωτικοί ρυθμοί" },
  { tag: "classical", label: "Κλασική", description: "Συμφωνική, πιάνο, όπερα & baroque" },
  { tag: "ambient", label: "Ambient", description: "Ατμοσφαιρικοί ήχοι & συγκέντρωση" },
  { tag: "80s", label: "80s", description: "Synthpop, new wave & χρυσή δεκαετία" },
  { tag: "90s", label: "90s", description: "Britpop, grunge, R&B & νοσταλγία" },
  { tag: "70s", label: "70s", description: "Disco, classic rock & soul groove" },
  { tag: "funk", label: "Funk & Soul", description: "Motown, groove & brass ενέργεια" },
  { tag: "blues", label: "Blues", description: "Delta, Chicago & ηλεκτρική κιθάρα" },
  { tag: "reggae", label: "Reggae", description: "Dub, roots & νησιώτικοι ρυθμοί" },
  { tag: "electronic", label: "Electronic", description: "House, techno, electronica & club" },
  { tag: "pop", label: "Pop", description: "Σύγχρονες επιτυχίες & διεθνές airplay" },
  { tag: "latin", label: "Latin", description: "Salsa, bossa nova, tango & bolero" },
  { tag: "folk", label: "Folk & World", description: "Παραδοσιακοί ήχοι & ακουστικές φωνές" },
  { tag: "news", label: "Ειδήσεις", description: "Ενημέρωση, talk radio & συνεντεύξεις" },
  { tag: "soundtrack", label: "Soundtracks", description: "Κινηματογραφική μουσική & scores" },
  { tag: "laika", label: "Λαϊκά & Ρεμπέτικα", description: "Αυθεντικά λαϊκά, ρεμπέτικα & ελληνικό γλέντι" },
  { tag: "indie", label: "Indie & Alt", description: "Ανεξάρτητη σκηνή, dream pop & alternative" },
  { tag: "soul", label: "Soul & R&B", description: "Neo-soul, R&B, Motown & ζεστές φωνές" },
  { tag: "disco", label: "Disco & Boogie", description: "Χρυσή disco, nu-disco & dance groove" },
  { tag: "house", label: "House & Deep", description: "Deep house, soulful house & lounge beats" },
  { tag: "lofi", label: "Lo-Fi & Study", description: "Χαλαρά beats για διάβασμα & συγκέντρωση" },
  { tag: "metal", label: "Metal & Hard", description: "Classic metal, hard rock & progressive" },
  { tag: "hiphop", label: "Hip-Hop & Rap", description: "Old school, boom bap & σύγχρονη hip-hop" },
  { tag: "bossa nova", label: "Bossa Nova", description: "Βραζιλιάνικη jazz, tropicalia & καλοκαίρι" },
  { tag: "acoustic", label: "Acoustic", description: "Unplugged, κιθάρες & singer-songwriter" },
  { tag: "meditation", label: "Διαλογισμός", description: "Ύπνος, spa, ήχοι φύσης & ηρεμία" },
  { tag: "sports", label: "Αθλητικά", description: "Ζωντανές μεταδόσεις, αγώνες & σχόλιο" },
];

export const FEATURED_COUNTRIES: Array<{ code: string; label: string; region: string }> = [
  { code: "GR", label: "Ελλάδα", region: "Ευρώπη" },
  { code: "CY", label: "Κύπρος", region: "Ευρώπη" },
  { code: "IT", label: "Ιταλία", region: "Ευρώπη" },
  { code: "FR", label: "Γαλλία", region: "Ευρώπη" },
  { code: "GB", label: "Ηνωμένο Βασίλειο", region: "Ευρώπη" },
  { code: "ES", label: "Ισπανία", region: "Ευρώπη" },
  { code: "DE", label: "Γερμανία", region: "Ευρώπη" },
  { code: "PT", label: "Πορτογαλία", region: "Ευρώπη" },
  { code: "US", label: "ΗΠΑ", region: "Αμερική" },
  { code: "BR", label: "Βραζιλία", region: "Αμερική" },
  { code: "AR", label: "Αργεντινή", region: "Αμερική" },
  { code: "JM", label: "Τζαμάικα", region: "Αμερική" },
  { code: "JP", label: "Ιαπωνία", region: "Ασία" },
  { code: "TR", label: "Τουρκία", region: "Ασία" },
  { code: "IS", label: "Ισλανδία", region: "Ευρώπη" },
  { code: "AU", label: "Αυστραλία", region: "Ωκεανία" },
];

export const AI_PROMPT_SUGGESTIONS: string[] = [
  "Ψάξε σταθμούς jazz από Τόκιο",
  "Θέλω ελληνικό έντεχνο από Θεσσαλονίκη",
  "Βάλε μου reggae από Τζαμάικα",
  "Χαλαρωτική ambient από Ισλανδία",
  "Κλασικά τραγούδια 80s από Λονδίνο",
  "Bossa nova και latin από Βραζιλία",
  "Ιταλικό ραδιόφωνο με παλιές επιτυχίες από Ρώμη",
  "Blues και funk από Σικάγο ή Νέα Ορλεάνη",
];

export const EQ_PRESETS: EqPreset[] = [
  { id: "flat", label: "Επίπεδο", gains: [0, 0, 0, 0, 0] },
  { id: "warm", label: "Ζεστός Λαμπάτος", gains: [4, 2.5, 0, -1, 1] },
  { id: "bass", label: "Βαθύ Μπάσο", gains: [6, 3.5, 0, 0.5, 1] },
  { id: "vocal", label: "Φωνή & Εκπομπή", gains: [-2, 1, 4.5, 3, 0] },
  { id: "vinyl", label: "Βινύλιο", gains: [2.5, 1.5, 0.5, -1.5, -2.5] },
  { id: "bright", label: "Κρυστάλλινο", gains: [0, 0, 1, 3.5, 5] },
];

export const EQ_BANDS = [
  { freq: 60, label: "60Hz" },
  { freq: 230, label: "230Hz" },
  { freq: 910, label: "910Hz" },
  { freq: 3600, label: "3.6k" },
  { freq: 12000, label: "12k" },
];

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Compute a deterministic nostalgic FM dial frequency (87.5–108.0 MHz) for a station
export function getStationFrequency(stationId: string): string {
  let hash = 0;
  for (let i = 0; i < stationId.length; i++) {
    hash = (hash * 31 + stationId.charCodeAt(i)) >>> 0;
  }
  const freq = 87.5 + (hash % 205) * 0.1;
  return freq.toFixed(1);
}

export function getCountryFlag(countryCode: string): string {
  const code = (countryCode || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return code
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

export const COUNTRY_NAME_GR: Record<string, string> = {
  GR: "Ελλάδα",
  CY: "Κύπρος",
  IT: "Ιταλία",
  FR: "Γαλλία",
  GB: "Ηνωμένο Βασίλειο",
  ES: "Ισπανία",
  DE: "Γερμανία",
  PT: "Πορτογαλία",
  US: "ΗΠΑ",
  BR: "Βραζιλία",
  AR: "Αργεντινή",
  JM: "Τζαμάικα",
  JP: "Ιαπωνία",
  TR: "Τουρκία",
  IS: "Ισλανδία",
  AU: "Αυστραλία",
  NL: "Ολλανδία",
  CA: "Καναδάς",
  CH: "Ελβετία",
  AT: "Αυστρία",
  BE: "Βέλγιο",
  SE: "Σουηδία",
  NO: "Νορβηγία",
  DK: "Δανία",
  PL: "Πολωνία",
  MX: "Μεξικό",
  RU: "Ρωσία",
  IE: "Ιρλανδία",
};

export interface BandSpec {
  id: RadioBand;
  label: string;
  fullNameGreek: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  marks: number[];
  descriptionGreek: string;
}

export const BAND_SPECS: Record<RadioBand, BandSpec> = {
  FM: {
    id: "FM",
    label: "FM",
    fullNameGreek: "Βραχέα FM (VHF)",
    unit: "MHz",
    min: 87.5,
    max: 108.0,
    step: 0.1,
    decimals: 1,
    marks: [88, 90, 92, 94, 96, 98, 100, 102, 104, 106, 108],
    descriptionGreek: "Κλασική μπάντα μουσικών & τοπικών σταθμών υψηλής πιστότητας",
  },
  MW: {
    id: "MW",
    label: "MW / AM",
    fullNameGreek: "Μεσαία Κύματα (AM)",
    unit: "kHz",
    min: 530,
    max: 1700,
    step: 9,
    decimals: 0,
    marks: [550, 700, 850, 1000, 1150, 1300, 1450, 1600],
    descriptionGreek: "Κλασικά μεσαία κύματα για ομιλίες, ειδήσεις & νοσταλγικούς σταθμούς",
  },
  SW: {
    id: "SW",
    label: "SW",
    fullNameGreek: "Βραχέα Κύματα (Shortwave)",
    unit: "MHz",
    min: 3.0,
    max: 26.0,
    step: 0.1,
    decimals: 1,
    marks: [3, 6, 9, 12, 15, 18, 21, 24],
    descriptionGreek: "Διεθνείς εκπομπές από μακρινές χώρες & ηπείρους",
  },
  LW: {
    id: "LW",
    label: "LW",
    fullNameGreek: "Μακρά Κύματα (Longwave)",
    unit: "kHz",
    min: 148,
    max: 283,
    step: 1,
    decimals: 0,
    marks: [150, 175, 200, 225, 250, 275],
    descriptionGreek: "Ευρωπαϊκές κλασικές, ενημερωτικές & ιστορικές συχνότητες",
  },
  DAB: {
    id: "DAB",
    label: "DAB+",
    fullNameGreek: "Ψηφιακή Μπάντα (DAB+)",
    unit: "CH",
    min: 5,
    max: 13,
    step: 0.1,
    decimals: 1,
    marks: [5, 6, 7, 8, 9, 10, 11, 12, 13],
    descriptionGreek: "Ψηφιακά κανάλια web radio & θεματικά streams",
  },
};

export const BAND_ORDER: RadioBand[] = ["FM", "MW", "SW", "LW", "DAB"];

export function getStationBandPosition(stationId: string, band: RadioBand): number {
  const spec = BAND_SPECS[band];
  let hash = 0;
  const seed = `${band}:${stationId}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const ratio = (hash % 1000) / 1000;
  const raw = spec.min + ratio * (spec.max - spec.min);
  const rounded = Math.round(raw / spec.step) * spec.step;
  return Number(Math.max(spec.min, Math.min(spec.max, rounded)).toFixed(spec.decimals));
}

export const DEFAULT_PROGRAM_BLOCKS: ProgramBlock[] = [
  {
    id: "blk-morning",
    title: "Πρωινός Καφές",
    startTime: "07:00",
    endTime: "10:30",
    genre: "greek",
    countryCode: "GR",
    rotateEveryMin: -1,
    switchOnTrackEnd: true,
    enabled: true,
  },
  {
    id: "blk-work",
    title: "Jazz Εργασίας",
    startTime: "10:30",
    endTime: "15:00",
    genre: "jazz",
    countryCode: "ALL",
    rotateEveryMin: -1,
    switchOnTrackEnd: true,
    enabled: true,
  },
  {
    id: "blk-afternoon",
    title: "Απογευματινό Rock",
    startTime: "15:00",
    endTime: "19:00",
    genre: "rock",
    countryCode: "ALL",
    rotateEveryMin: -1,
    switchOnTrackEnd: true,
    enabled: true,
  },
  {
    id: "blk-evening",
    title: "Ηλιοβασίλεμα Chillout",
    startTime: "19:00",
    endTime: "22:30",
    genre: "chillout",
    countryCode: "ALL",
    rotateEveryMin: -1,
    switchOnTrackEnd: true,
    enabled: true,
  },
  {
    id: "blk-night",
    title: "Νυχτερινή Χαλάρωση",
    startTime: "22:30",
    endTime: "07:00",
    genre: "ambient",
    countryCode: "ALL",
    rotateEveryMin: -1,
    switchOnTrackEnd: true,
    enabled: true,
  },
];

export const PROGRAM_TEMPLATES: Array<{
  id: string;
  title: string;
  description: string;
  blocks: Omit<ProgramBlock, "id">[];
}> = [
  {
    id: "allday",
    title: "Ολοήμερο Ταξίδι",
    description: "Ελληνικά το πρωί, Jazz μεσημέρι, Rock απόγευμα, Chillout & Ambient βράδυ.",
    blocks: DEFAULT_PROGRAM_BLOCKS.map(({ id: _id, ...rest }) => rest),
  },
  {
    id: "greek-day",
    title: "Ελληνικές Στιγμές",
    description: "Πρωί ελληνικό ραδιόφωνο, μεσημέρι folk & ακουστικά, βράδυ χαλαρωτικά.",
    blocks: [
      { title: "Πρωινή Ενημέρωση & Μουσική", startTime: "07:00", endTime: "11:00", genre: "greek", countryCode: "GR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Μεσημεριανό Κύμα", startTime: "11:00", endTime: "17:00", genre: "greek", countryCode: "GR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Ελληνικά & Κύπρος", startTime: "17:00", endTime: "22:00", genre: "greek", countryCode: "CY", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Νυχτερινές Μπαλάντες", startTime: "22:00", endTime: "07:00", genre: "chillout", countryCode: "GR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "jazz-world",
    title: "Παγκόσμια Jazz & Soul",
    description: "Εναλλαγή σταθμών jazz, funk, soul και blues όλη μέρα.",
    blocks: [
      { title: "Morning Groove", startTime: "06:00", endTime: "12:00", genre: "funk", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Midday Jazz Club", startTime: "12:00", endTime: "18:00", genre: "jazz", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Evening Blues", startTime: "18:00", endTime: "23:00", genre: "blues", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Late Night Jazz", startTime: "23:00", endTime: "06:00", genre: "jazz", countryCode: "JP", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "retro-decades",
    title: "Ταξίδι στις Δεκαετίες",
    description: "70s το πρωί, 80s το μεσημέρι, 90s το απόγευμα και κλασική τη νύχτα.",
    blocks: [
      { title: "Χρυσά 70s", startTime: "08:00", endTime: "13:00", genre: "70s", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Κύμα 80s", startTime: "13:00", endTime: "18:00", genre: "80s", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Νοσταλγία 90s", startTime: "18:00", endTime: "23:00", genre: "90s", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Νυχτερινή Κλασική", startTime: "23:00", endTime: "08:00", genre: "classical", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "rock-world",
    title: "Παγκόσμιο Rock & Metal",
    description: "Βρετανικό rock πρωί, classic rock ΗΠΑ, indie απόγευμα και hard/metal βράδυ.",
    blocks: [
      { title: "British Rock Morning", startTime: "07:00", endTime: "12:00", genre: "rock", countryCode: "GB", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Classic Rock USA", startTime: "12:00", endTime: "17:00", genre: "rock", countryCode: "US", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Indie & Alternative", startTime: "17:00", endTime: "22:00", genre: "indie", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Late Night Metal", startTime: "22:00", endTime: "07:00", genre: "metal", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "electronic-club",
    title: "House & Electronic",
    description: "Chillout πρωί, γερμανικό deep house, γαλλικό electro και ambient τη νύχτα.",
    blocks: [
      { title: "Morning Chill Electronic", startTime: "07:00", endTime: "13:00", genre: "chillout", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Deep House (Γερμανία)", startTime: "13:00", endTime: "18:00", genre: "house", countryCode: "DE", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "French Electro & Dance", startTime: "18:00", endTime: "23:00", genre: "electronic", countryCode: "FR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "After-Hours Ambient", startTime: "23:00", endTime: "07:00", genre: "ambient", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "focus-study",
    title: "Εργασία & Lo-Fi Focus",
    description: "Ακουστικά το πρωί, lo-fi για συγκέντρωση, κλασική απόγευμα και διαλογισμός βράδυ.",
    blocks: [
      { title: "Acoustic Start", startTime: "06:00", endTime: "11:00", genre: "acoustic", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Lo-Fi Study Beats", startTime: "11:00", endTime: "16:00", genre: "lofi", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Classical Focus (DE)", startTime: "16:00", endTime: "21:00", genre: "classical", countryCode: "DE", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Ύπνος & Διαλογισμός", startTime: "21:00", endTime: "06:00", genre: "meditation", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "latin-tropical",
    title: "Latin, Bossa & Reggae",
    description: "Bossa nova από Βραζιλία, ισπανικά latin, reggae Τζαμάικας και Αργεντινή.",
    blocks: [
      { title: "Morning Bossa Nova", startTime: "07:00", endTime: "12:00", genre: "bossa nova", countryCode: "BR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Latin & Salsa", startTime: "12:00", endTime: "17:00", genre: "latin", countryCode: "ES", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Reggae Sunset", startTime: "17:00", endTime: "22:00", genre: "reggae", countryCode: "JM", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Noche Argentina", startTime: "22:00", endTime: "07:00", genre: "latin", countryCode: "AR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "disco-funk-soul",
    title: "Disco, Funk & Soul",
    description: "Κλασική soul ΗΠΑ, funk groove, disco & boogie και βραδινό UK R&B.",
    blocks: [
      { title: "Morning Soul Classics", startTime: "07:00", endTime: "12:00", genre: "soul", countryCode: "US", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Funk & Groove", startTime: "12:00", endTime: "17:00", genre: "funk", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Disco & Boogie Fever", startTime: "17:00", endTime: "22:00", genre: "disco", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Late Night R&B (UK)", startTime: "22:00", endTime: "07:00", genre: "soul", countryCode: "GB", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "classical-cinema",
    title: "Κλασική & Soundtracks",
    description: "Ιταλική κλασική, συμφωνική Γαλλία, μουσική κινηματογράφου και νυχτερινά ambient.",
    blocks: [
      { title: "Κλασική Ιταλία", startTime: "07:00", endTime: "12:00", genre: "classical", countryCode: "IT", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Συμφωνική Γαλλία", startTime: "12:00", endTime: "17:00", genre: "classical", countryCode: "FR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Cinema Soundtracks", startTime: "17:00", endTime: "22:00", genre: "soundtrack", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Νυχτερινά Ορχηστρικά", startTime: "22:00", endTime: "07:00", genre: "ambient", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "hiphop-urban",
    title: "Hip-Hop & Urban Global",
    description: "Hip-hop από ΗΠΑ, Γαλλία & Ηνωμένο Βασίλειο και χαλαρό chillhop τη νύχτα.",
    blocks: [
      { title: "US Hip-Hop & Beats", startTime: "07:00", endTime: "12:00", genre: "hiphop", countryCode: "US", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "French Urban", startTime: "12:00", endTime: "17:00", genre: "hiphop", countryCode: "FR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "UK Urban & Rap", startTime: "17:00", endTime: "22:00", genre: "hiphop", countryCode: "GB", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Chillhop Late Night", startTime: "22:00", endTime: "07:00", genre: "lofi", countryCode: "ALL", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
  {
    id: "europe-tour",
    title: "Γύρος της Ευρώπης",
    description: "Παρίσι, Ρώμη, Λονδίνο, Μαδρίτη και Ρέικιαβικ σε ένα 24ωρο ραδιοφωνικό ταξίδι.",
    blocks: [
      { title: "Παρίσι · Pop & Chanson", startTime: "07:00", endTime: "11:00", genre: "pop", countryCode: "FR", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Ρώμη · Ιταλικό Ραδιόφωνο", startTime: "11:00", endTime: "15:00", genre: "pop", countryCode: "IT", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Λονδίνο · Indie & Alt", startTime: "15:00", endTime: "19:00", genre: "indie", countryCode: "GB", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Μαδρίτη · Ισπανικές Βραδιές", startTime: "19:00", endTime: "23:00", genre: "latin", countryCode: "ES", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
      { title: "Ρέικιαβικ · Ambient Νύχτα", startTime: "23:00", endTime: "07:00", genre: "ambient", countryCode: "IS", rotateEveryMin: -1, switchOnTrackEnd: true, enabled: true },
    ],
  },
];

export function isTimeInBlock(nowMinutes: number, start: string, end: string): boolean {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return nowMinutes >= startMin && nowMinutes < endMin;
  }
  // Overnight wrap (e.g. 22:30 -> 07:00)
  return nowMinutes >= startMin || nowMinutes < endMin;
}

