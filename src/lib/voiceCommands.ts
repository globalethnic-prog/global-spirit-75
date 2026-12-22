import type { ActiveTab } from "../types/radio";

export type VoiceLang = "el-GR" | "en-US";

export type VoiceActionType =
  | "play"
  | "pause"
  | "next"
  | "prev"
  | "mute"
  | "unmute"
  | "volume_up"
  | "volume_down"
  | "set_volume"
  | "random"
  | "record_start"
  | "record_stop"
  | "navigate"
  | "search_stations"
  | "ai_search"
  | "clear_filters";

export interface ParsedVoiceCommand {
  raw: string;
  normalized: string;
  detectedLang: "el" | "en";
  action: VoiceActionType;
  volume?: number; // 0..1
  tab?: ActiveTab;
  countryCode?: string;
  genre?: string;
  cityQuery?: string;
  searchQuery?: string;
  displayLabel: string;
}

export interface VoiceExamplePhrase {
  lang: "el" | "en";
  text: string;
}

export const VOICE_EXAMPLE_PHRASES: VoiceExamplePhrase[] = [
  { lang: "el", text: "Βάλε jazz από Ιαπωνία" },
  { lang: "el", text: "Ελληνικά έντεχνα από Θεσσαλονίκη" },
  { lang: "el", text: "Rock από Αγγλία" },
  { lang: "el", text: "Επόμενος σταθμός" },
  { lang: "el", text: "Παύση" },
  { lang: "el", text: "Τυχαίος σταθμός" },
  { lang: "en", text: "Play jazz from Tokyo" },
  { lang: "en", text: "Greek music from Athens" },
  { lang: "en", text: "Reggae from Jamaica" },
  { lang: "en", text: "Next station" },
  { lang: "en", text: "Volume 50" },
  { lang: "en", text: "Random station" },
];

export function normalizeVoiceText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip Greek tonos & Latin diacritics
    .replace(/[.,!?;:«»"'`()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectLanguage(text: string, preferred: VoiceLang = "el-GR"): "el" | "en" {
  const greekChars = (text.match(/[\u0370-\u03ff\u1f00-\u1fff]/g) || []).length;
  const latinChars = (text.match(/[a-zA-Z]/g) || []).length;
  if (greekChars > 0 && greekChars >= latinChars * 0.4) return "el";
  if (latinChars > 0 && greekChars === 0) return "en";
  return preferred.startsWith("en") ? "en" : "el";
}

interface AliasEntry {
  key: string;
  aliases: string[];
  labelEl: string;
  labelEn: string;
}

const GENRE_ALIASES: AliasEntry[] = [
  {
    key: "greek",
    aliases: [
      "ελληνικα",
      "ελληνικο",
      "ελληνικος",
      "εντεχνο",
      "εντεχνα",
      "λαικο",
      "λαικα",
      "ρεμπετικο",
      "ρεμπετικα",
      "νησιωτικα",
      "greek",
      "entehno",
      "laika",
      "rebetiko",
      "ellhnika",
      "ellinika",
    ],
    labelEl: "Ελληνικά",
    labelEn: "Greek",
  },
  {
    key: "jazz",
    aliases: ["τζαζ", "jazz", "smooth jazz", "bebop", "swing", "tzaz"],
    labelEl: "Jazz",
    labelEn: "Jazz",
  },
  {
    key: "rock",
    aliases: ["ροκ", "rock", "classic rock", "indie", "alternative", "metal", "μεταλ", "rok"],
    labelEl: "Rock",
    labelEn: "Rock",
  },
  {
    key: "pop",
    aliases: ["ποπ", "pop", "hits", "επιτυχιες", "mainstream", "top 40"],
    labelEl: "Pop",
    labelEn: "Pop",
  },
  {
    key: "classical",
    aliases: ["κλασικη", "κλασικο", "κλασικης", "οπερα", "πιανο", "συμφωνικη", "classical", "opera", "piano", "symphony", "baroque"],
    labelEl: "Κλασική",
    labelEn: "Classical",
  },
  {
    key: "chillout",
    aliases: ["τσιλ", "τσιλαουτ", "χαλαρωτικα", "χαλαρη", "χαλαρο", "λουντζ", "chillout", "chill", "lounge", "downtempo", "relax"],
    labelEl: "Chillout",
    labelEn: "Chillout",
  },
  {
    key: "ambient",
    aliases: ["αμπιεντ", "ατμοσφαιρικη", "ατμοσφαιρικο", "ambient", "meditation", "διαλογισμος", "sleep"],
    labelEl: "Ambient",
    labelEn: "Ambient",
  },
  {
    key: "reggae",
    aliases: ["ρεγκε", "ρεγγε", "reggae", "dub", "ska", "regge"],
    labelEl: "Reggae",
    labelEn: "Reggae",
  },
  {
    key: "blues",
    aliases: ["μπλουζ", "blues", "blouz"],
    labelEl: "Blues",
    labelEn: "Blues",
  },
  {
    key: "funk",
    aliases: ["φανκ", "σουλ", "funk", "soul", "motown", "groove", "disco", "ντισκο"],
    labelEl: "Funk & Soul",
    labelEn: "Funk & Soul",
  },
  {
    key: "electronic",
    aliases: ["ηλεκτρονικη", "χαουζ", "χαους", "τεκνο", "τρανς", "electronic", "house", "techno", "trance", "edm", "dance", "ντανς", "club"],
    labelEl: "Electronic",
    labelEn: "Electronic",
  },
  {
    key: "latin",
    aliases: ["λατιν", "σαλσα", "μποσα νοβα", "τανγκο", "latin", "salsa", "bossa nova", "bossa", "tango", "bolero"],
    labelEl: "Latin",
    labelEn: "Latin",
  },
  {
    key: "folk",
    aliases: ["φολκ", "παραδοσιακα", "παραδοσιακη", "world", "folk", "ethnic", "εθνικ", "acoustic", "ακουστικη"],
    labelEl: "Folk & World",
    labelEn: "Folk & World",
  },
  {
    key: "news",
    aliases: ["ειδησεις", "ενημερωση", "ομιλιες", "αθλητικα", "news", "talk", "sports", "sport", "info"],
    labelEl: "Ειδήσεις",
    labelEn: "News & Talk",
  },
  {
    key: "80s",
    aliases: ["80s", "80", "eighties", "δεκαετια του 80", "ογδοντα"],
    labelEl: "80s",
    labelEn: "80s",
  },
  {
    key: "90s",
    aliases: ["90s", "90", "nineties", "δεκαετια του 90", "ενενηντα"],
    labelEl: "90s",
    labelEn: "90s",
  },
  {
    key: "70s",
    aliases: ["70s", "70", "seventies", "δεκαετια του 70", "εβδομηντα"],
    labelEl: "70s",
    labelEn: "70s",
  },
  {
    key: "soundtrack",
    aliases: ["soundtrack", "soundtracks", "κινηματογραφικη", "ταινιες", "movie", "cinema", "ost"],
    labelEl: "Soundtracks",
    labelEn: "Soundtracks",
  },
];

const COUNTRY_ALIASES: AliasEntry[] = [
  { key: "GR", aliases: ["ελλαδα", "ελλαδος", "ελλαδας", "greece", "ellada"], labelEl: "Ελλάδα", labelEn: "Greece" },
  { key: "CY", aliases: ["κυπρο", "κυπρος", "κυπρου", "κυπριακο", "cyprus"], labelEl: "Κύπρος", labelEn: "Cyprus" },
  { key: "IT", aliases: ["ιταλια", "ιταλιας", "ιταλικο", "ιταλικα", "italy", "italian"], labelEl: "Ιταλία", labelEn: "Italy" },
  { key: "FR", aliases: ["γαλλια", "γαλλιας", "γαλλικο", "γαλλικα", "france", "french"], labelEl: "Γαλλία", labelEn: "France" },
  { key: "GB", aliases: ["αγγλια", "αγγλιας", "βρετανια", "ηβ", "ηνωμενο βασιλειο", "uk", "england", "britain", "united kingdom", "british"], labelEl: "Ην. Βασίλειο", labelEn: "UK" },
  { key: "ES", aliases: ["ισπανια", "ισπανιας", "ισπανικο", "ισπανικα", "spain", "spanish"], labelEl: "Ισπανία", labelEn: "Spain" },
  { key: "DE", aliases: ["γερμανια", "γερμανιας", "γερμανικο", "germany", "german"], labelEl: "Γερμανία", labelEn: "Germany" },
  { key: "PT", aliases: ["πορτογαλια", "πορτογαλιας", "πορτογαλικο", "portugal", "portuguese"], labelEl: "Πορτογαλία", labelEn: "Portugal" },
  { key: "US", aliases: ["αμερικη", "αμερικης", "ηπα", "αμερικανικο", "usa", "us", "america", "american", "united states"], labelEl: "ΗΠΑ", labelEn: "USA" },
  { key: "BR", aliases: ["βραζιλια", "βραζιλιας", "βραζιλιανικο", "brazil", "brazilian"], labelEl: "Βραζιλία", labelEn: "Brazil" },
  { key: "AR", aliases: ["αργεντινη", "αργεντινης", "argentina"], labelEl: "Αργεντινή", labelEn: "Argentina" },
  { key: "JM", aliases: ["τζαμαικα", "τζαμαικας", "jamaica", "jamaican"], labelEl: "Τζαμάικα", labelEn: "Jamaica" },
  { key: "JP", aliases: ["ιαπωνια", "ιαπωνιας", "ιαπωνικο", "japan", "japanese"], labelEl: "Ιαπωνία", labelEn: "Japan" },
  { key: "TR", aliases: ["τουρκια", "τουρκιας", "τουρκικο", "turkey", "turkish"], labelEl: "Τουρκία", labelEn: "Turkey" },
  { key: "IS", aliases: ["ισλανδια", "ισλανδιας", "iceland", "icelandic"], labelEl: "Ισλανδία", labelEn: "Iceland" },
  { key: "AU", aliases: ["αυστραλια", "αυστραλιας", "australia", "australian"], labelEl: "Αυστραλία", labelEn: "Australia" },
  { key: "NL", aliases: ["ολλανδια", "ολλανδιας", "netherlands", "holland", "dutch"], labelEl: "Ολλανδία", labelEn: "Netherlands" },
  { key: "CA", aliases: ["καναδα", "καναδας", "canada", "canadian"], labelEl: "Καναδάς", labelEn: "Canada" },
  { key: "CH", aliases: ["ελβετια", "ελβετιας", "switzerland", "swiss"], labelEl: "Ελβετία", labelEn: "Switzerland" },
  { key: "AT", aliases: ["αυστρια", "αυστριας", "austria", "austrian"], labelEl: "Αυστρία", labelEn: "Austria" },
  { key: "BE", aliases: ["βελγιο", "βελγιου", "belgium", "belgian"], labelEl: "Βέλγιο", labelEn: "Belgium" },
  { key: "SE", aliases: ["σουηδια", "σουηδιας", "sweden", "swedish"], labelEl: "Σουηδία", labelEn: "Sweden" },
  { key: "IE", aliases: ["ιρλανδια", "ιρλανδιας", "ireland", "irish"], labelEl: "Ιρλανδία", labelEn: "Ireland" },
  { key: "MX", aliases: ["μεξικο", "μεξικου", "mexico", "mexican"], labelEl: "Μεξικό", labelEn: "Mexico" },
  { key: "PL", aliases: ["πολωνια", "πολωνιας", "poland", "polish"], labelEl: "Πολωνία", labelEn: "Poland" },
  { key: "NO", aliases: ["νορβηγια", "νορβηγιας", "norway", "norwegian"], labelEl: "Νορβηγία", labelEn: "Norway" },
  { key: "DK", aliases: ["δανια", "δανιας", "denmark", "danish"], labelEl: "Δανία", labelEn: "Denmark" },
];

interface CityEntry {
  aliases: string[];
  cityEn: string;
  countryCode: string;
}

const CITY_ALIASES: CityEntry[] = [
  { aliases: ["αθηνα", "αθηνας", "athens"], cityEn: "Athens", countryCode: "GR" },
  { aliases: ["θεσσαλονικη", "θεσσαλονικης", "σαλονικη", "thessaloniki"], cityEn: "Thessaloniki", countryCode: "GR" },
  { aliases: ["κρητη", "κρητης", "ηρακλειο", "χανια", "crete", "heraklion", "chania"], cityEn: "Crete", countryCode: "GR" },
  { aliases: ["πατρα", "πατρας", "patras"], cityEn: "Patras", countryCode: "GR" },
  { aliases: ["ροδος", "ροδο", "rhodes"], cityEn: "Rhodes", countryCode: "GR" },
  { aliases: ["λεμεσος", "λευκωσια", "nicosia", "limassol"], cityEn: "Nicosia", countryCode: "CY" },
  { aliases: ["τοκιο", "tokyo"], cityEn: "Tokyo", countryCode: "JP" },
  { aliases: ["λονδινο", "λονδινου", "london"], cityEn: "London", countryCode: "GB" },
  { aliases: ["παρισι", "παρισιου", "paris"], cityEn: "Paris", countryCode: "FR" },
  { aliases: ["ρωμη", "ρωμης", "rome"], cityEn: "Rome", countryCode: "IT" },
  { aliases: ["μιλανο", "milan"], cityEn: "Milan", countryCode: "IT" },
  { aliases: ["βερολινο", "βερολινου", "berlin"], cityEn: "Berlin", countryCode: "DE" },
  { aliases: ["μαδριτη", "madrid"], cityEn: "Madrid", countryCode: "ES" },
  { aliases: ["βαρκελωνη", "barcelona"], cityEn: "Barcelona", countryCode: "ES" },
  { aliases: ["λισαβωνα", "lisbon"], cityEn: "Lisbon", countryCode: "PT" },
  { aliases: ["νεα υορκη", "new york", "nyc"], cityEn: "New York", countryCode: "US" },
  { aliases: ["σικαγο", "chicago"], cityEn: "Chicago", countryCode: "US" },
  { aliases: ["μαϊαμι", "μαιαμι", "miami"], cityEn: "Miami", countryCode: "US" },
  { aliases: ["λος αντζελες", "los angeles", "la"], cityEn: "Los Angeles", countryCode: "US" },
  { aliases: ["νεα ορλεανη", "new orleans"], cityEn: "New Orleans", countryCode: "US" },
  { aliases: ["κωνσταντινουπολη", "istanbul"], cityEn: "Istanbul", countryCode: "TR" },
  { aliases: ["βιεννη", "vienna"], cityEn: "Vienna", countryCode: "AT" },
  { aliases: ["αμστερνταμ", "amsterdam"], cityEn: "Amsterdam", countryCode: "NL" },
  { aliases: ["ριο", "rio"], cityEn: "Rio de Janeiro", countryCode: "BR" },
  { aliases: ["μπουενος αιρες", "buenos aires"], cityEn: "Buenos Aires", countryCode: "AR" },
];

function containsPhrase(haystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|\\s)${escaped}(\\s|$)`, "i");
  return re.test(haystack);
}

function matchEntry(haystack: string, entries: AliasEntry[]): AliasEntry | undefined {
  let best: { entry: AliasEntry; len: number } | undefined;
  for (const entry of entries) {
    for (const alias of entry.aliases) {
      if (containsPhrase(haystack, alias)) {
        if (!best || alias.length > best.len) {
          best = { entry, len: alias.length };
        }
      }
    }
  }
  return best?.entry;
}

function matchCity(haystack: string): CityEntry | undefined {
  let best: { entry: CityEntry; len: number } | undefined;
  for (const entry of CITY_ALIASES) {
    for (const alias of entry.aliases) {
      if (containsPhrase(haystack, alias)) {
        if (!best || alias.length > best.len) {
          best = { entry, len: alias.length };
        }
      }
    }
  }
  return best?.entry;
}

const STOP_WORDS = new Set([
  // Greek filler verbs/prepositions
  "βαλε", "βαλεμου", "μου", "παιξε", "ανοιξε", "βρες", "ψαξε", "θελω", "σταθμο", "σταθμοι", "σταθμους",
  "ραδιοφωνο", "ραδιο", "μουσικη", "απο", "την", "τον", "το", "τα", "της", "του", "των", "στο", "στη",
  "στην", "στον", "σε", "με", "και", "ενα", "εναν", "μια", "για", "παρακαλω", "δείξε", "δειξε", "ακουσω",
  "να", "τι", "ειδος", "χωρα", "ακουσε", "συντονισε", "συντονισου",
  // English filler verbs/prepositions
  "play", "find", "search", "open", "show", "give", "me", "put", "on", "station", "stations", "radio",
  "music", "from", "in", "of", "the", "a", "an", "to", "with", "and", "please", "want", "listen",
  "tune", "into", "some", "for", "channel", "genre", "country",
]);

function stripMatchedTerms(text: string, matchedTerms: string[]): string {
  let out = ` ${text} `;
  for (const term of matchedTerms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(^|\\s)${escaped}(\\s|$)`, "gi"), " ");
  }
  return out
    .split(/\s+/)
    .filter((w) => w && !STOP_WORDS.has(w))
    .join(" ")
    .trim();
}

export function parseVoiceCommand(rawText: string, preferredLang: VoiceLang = "el-GR"): ParsedVoiceCommand {
  const raw = rawText.trim();
  const normalized = normalizeVoiceText(raw);
  const detectedLang = detectLanguage(raw, preferredLang);
  const isEn = detectedLang === "en";

  // 1. Exact/direct playback & control commands
  const wordCount = normalized.split(" ").filter(Boolean).length;

  // Volume percentage: "ένταση 60", "volume 40%", "φωνή στο 80"
  const volMatch = normalized.match(
    /(?:ενταση|φωνη|volume|vol|level)(?:\s+(?:στο|στη|at|to))?\s+(\d{1,3})\s*%?/
  );
  if (volMatch) {
    const pct = Math.max(0, Math.min(100, Number(volMatch[1])));
    return {
      raw,
      normalized,
      detectedLang,
      action: "set_volume",
      volume: pct / 100,
      displayLabel: isEn ? `Volume set to ${pct}%` : `Ένταση στο ${pct}%`,
    };
  }

  // Mute / Unmute
  if (
    containsPhrase(normalized, "αρση σιγασης") ||
    containsPhrase(normalized, "ξεσιγασε") ||
    containsPhrase(normalized, "ανοιξε τον ηχο") ||
    containsPhrase(normalized, "unmute") ||
    containsPhrase(normalized, "sound on")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "unmute",
      displayLabel: isEn ? "Sound unmuted" : "Άρση σίγασης",
    };
  }
  if (
    containsPhrase(normalized, "σιγαση") ||
    containsPhrase(normalized, "κλεισε τον ηχο") ||
    containsPhrase(normalized, "mute") ||
    containsPhrase(normalized, "silence")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "mute",
      displayLabel: isEn ? "Muted" : "Σίγαση",
    };
  }

  // Volume up / down
  if (
    containsPhrase(normalized, "δυναμωσε") ||
    containsPhrase(normalized, "πιο δυνατα") ||
    containsPhrase(normalized, "ανεβασε ενταση") ||
    containsPhrase(normalized, "ανεβασε την ενταση") ||
    containsPhrase(normalized, "volume up") ||
    containsPhrase(normalized, "louder") ||
    containsPhrase(normalized, "turn it up") ||
    containsPhrase(normalized, "turn up")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "volume_up",
      displayLabel: isEn ? "Volume up" : "Αύξηση έντασης",
    };
  }
  if (
    containsPhrase(normalized, "χαμηλωσε") ||
    containsPhrase(normalized, "πιο σιγα") ||
    containsPhrase(normalized, "κατεβασε ενταση") ||
    containsPhrase(normalized, "κατεβασε την ενταση") ||
    containsPhrase(normalized, "volume down") ||
    containsPhrase(normalized, "quieter") ||
    containsPhrase(normalized, "softer") ||
    containsPhrase(normalized, "turn it down") ||
    containsPhrase(normalized, "turn down")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "volume_down",
      displayLabel: isEn ? "Volume down" : "Μείωση έντασης",
    };
  }

  // Recording start / stop
  if (
    containsPhrase(normalized, "σταματα την εγγραφη") ||
    containsPhrase(normalized, "σταματα εγγραφη") ||
    containsPhrase(normalized, "σταματα την ηχογραφηση") ||
    containsPhrase(normalized, "stop recording")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "record_stop",
      displayLabel: isEn ? "Stopping recording" : "Διακοπή ηχογράφησης",
    };
  }
  if (
    containsPhrase(normalized, "ξεκινα εγγραφη") ||
    containsPhrase(normalized, "ξεκινα ηχογραφηση") ||
    containsPhrase(normalized, "ηχογραφησε") ||
    containsPhrase(normalized, "start recording") ||
    containsPhrase(normalized, "record this") ||
    normalized === "record"
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "record_start",
      displayLabel: isEn ? "Starting recording" : "Έναρξη ηχογράφησης",
    };
  }

  // Next / Previous station
  if (
    containsPhrase(normalized, "επομενος") ||
    containsPhrase(normalized, "επομενο") ||
    containsPhrase(normalized, "επομενη") ||
    containsPhrase(normalized, "αλλαγη σταθμου") ||
    containsPhrase(normalized, "αλλαξε σταθμο") ||
    containsPhrase(normalized, "next") ||
    containsPhrase(normalized, "skip")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "next",
      displayLabel: isEn ? "Next station" : "Επόμενος σταθμός",
    };
  }
  if (
    containsPhrase(normalized, "προηγουμενος") ||
    containsPhrase(normalized, "προηγουμενο") ||
    containsPhrase(normalized, "προηγουμενη") ||
    containsPhrase(normalized, "previous") ||
    containsPhrase(normalized, "prev") ||
    containsPhrase(normalized, "go back")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "prev",
      displayLabel: isEn ? "Previous station" : "Προηγούμενος σταθμός",
    };
  }

  // Random jump
  if (
    containsPhrase(normalized, "τυχαιο") ||
    containsPhrase(normalized, "τυχαιος") ||
    containsPhrase(normalized, "τυχαια") ||
    containsPhrase(normalized, "εκπληξη") ||
    containsPhrase(normalized, "random") ||
    containsPhrase(normalized, "surprise me")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "random",
      displayLabel: isEn ? "Tuning random station" : "Τυχαίο ταξίδι σταθμού",
    };
  }

  // Clear filters
  if (
    containsPhrase(normalized, "ολοι οι σταθμοι") ||
    containsPhrase(normalized, "καθαρισε φιλτρα") ||
    containsPhrase(normalized, "καθαρισμος φιλτρων") ||
    containsPhrase(normalized, "clear filters") ||
    containsPhrase(normalized, "all stations") ||
    containsPhrase(normalized, "reset filters")
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "clear_filters",
      displayLabel: isEn ? "Showing all stations" : "Εμφάνιση όλων των σταθμών",
    };
  }

  // Pause / Stop playback
  if (
    wordCount <= 3 &&
    (containsPhrase(normalized, "παυση") ||
      containsPhrase(normalized, "στοπ") ||
      containsPhrase(normalized, "σταματα") ||
      containsPhrase(normalized, "pause") ||
      containsPhrase(normalized, "stop"))
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "pause",
      displayLabel: isEn ? "Paused" : "Παύση αναπαραγωγής",
    };
  }

  // Resume / Play (only when short with no station/genre info)
  if (
    wordCount <= 2 &&
    (containsPhrase(normalized, "παιξε") ||
      containsPhrase(normalized, "συνεχισε") ||
      containsPhrase(normalized, "αναπαραγωγη") ||
      containsPhrase(normalized, "play") ||
      containsPhrase(normalized, "resume") ||
      containsPhrase(normalized, "start"))
  ) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "play",
      displayLabel: isEn ? "Playing" : "Αναπαραγωγή",
    };
  }

  // Navigation intents (only when user didn't also mention a genre or country)
  const genreMatch = matchEntry(normalized, GENRE_ALIASES);
  const countryMatch = matchEntry(normalized, COUNTRY_ALIASES);
  const cityMatch = matchCity(normalized);

  if (!genreMatch && !countryMatch && !cityMatch) {
    if (containsPhrase(normalized, "αγαπημενα") || containsPhrase(normalized, "favorites") || containsPhrase(normalized, "favourites")) {
      return {
        raw,
        normalized,
        detectedLang,
        action: "navigate",
        tab: "favorites",
        displayLabel: isEn ? "Opened Favorites" : "Άνοιγμα Αγαπημένων",
      };
    }
    if (containsPhrase(normalized, "εγγραφες") || containsPhrase(normalized, "ηχογραφησεις") || containsPhrase(normalized, "recordings")) {
      return {
        raw,
        normalized,
        detectedLang,
        action: "navigate",
        tab: "recordings",
        displayLabel: isEn ? "Opened Recordings" : "Άνοιγμα Εγγραφών",
      };
    }
    if (containsPhrase(normalized, "προγραμμα") || containsPhrase(normalized, "schedule") || containsPhrase(normalized, "program")) {
      return {
        raw,
        normalized,
        detectedLang,
        action: "navigate",
        tab: "program",
        displayLabel: isEn ? "Opened Schedule" : "Άνοιγμα Προγράμματος",
      };
    }
    if (containsPhrase(normalized, "ειδη") || containsPhrase(normalized, "χωρες") || containsPhrase(normalized, "genres") || containsPhrase(normalized, "countries")) {
      return {
        raw,
        normalized,
        detectedLang,
        action: "navigate",
        tab: "genres",
        displayLabel: isEn ? "Opened Genres & Countries" : "Άνοιγμα Ειδών & Χωρών",
      };
    }
    if (containsPhrase(normalized, "αρχικη") || containsPhrase(normalized, "ανακαλυψη") || containsPhrase(normalized, "home") || containsPhrase(normalized, "discover")) {
      return {
        raw,
        normalized,
        detectedLang,
        action: "navigate",
        tab: "discover",
        displayLabel: isEn ? "Opened Discover" : "Άνοιγμα Ανακάλυψης",
      };
    }
  }

  // 2. Structured Station Search (genre + country/city)
  const resolvedCountry = countryMatch?.key || cityMatch?.countryCode;
  const matchedAliases: string[] = [];
  if (genreMatch) matchedAliases.push(...genreMatch.aliases);
  if (countryMatch) matchedAliases.push(...countryMatch.aliases);
  if (cityMatch) matchedAliases.push(...cityMatch.aliases);

  const leftoverQuery = stripMatchedTerms(normalized, matchedAliases);

  if (genreMatch || resolvedCountry) {
    // If there is a complex leftover phrase (e.g., mood/decade/specific nuance > 1 word) or city + Greek subgenre,
    // use AI search for the best curated match!
    const hasSubGenreNuance =
      normalized.includes("εντεχν") ||
      normalized.includes("λαικ") ||
      normalized.includes("ρεμπετικ") ||
      normalized.includes("bossa") ||
      normalized.includes("μποσα");

    const parts: string[] = [];
    if (genreMatch) parts.push(isEn ? genreMatch.labelEn : genreMatch.labelEl);
    if (cityMatch) {
      parts.push(cityMatch.cityEn);
    } else if (countryMatch) {
      parts.push(isEn ? countryMatch.labelEn : countryMatch.labelEl);
    }
    if (leftoverQuery && !hasSubGenreNuance) {
      parts.push(`«${leftoverQuery}»`);
    }

    const label = isEn
      ? `Finding ${parts.join(" · ")}`
      : `Αναζήτηση: ${parts.join(" · ")}`;

    if (cityMatch || hasSubGenreNuance || leftoverQuery.split(" ").filter(Boolean).length >= 2) {
      return {
        raw,
        normalized,
        detectedLang,
        action: "ai_search",
        genre: genreMatch?.key,
        countryCode: resolvedCountry,
        cityQuery: cityMatch?.cityEn,
        searchQuery: raw,
        displayLabel: label,
      };
    }

    return {
      raw,
      normalized,
      detectedLang,
      action: "search_stations",
      genre: genreMatch?.key,
      countryCode: resolvedCountry,
      searchQuery: leftoverQuery || undefined,
      displayLabel: label,
    };
  }

  // 3. Open-ended station name / freeform request -> AI search if multi-word, else fast station search
  const cleanedFreeform = stripMatchedTerms(normalized, []);
  if (cleanedFreeform.split(" ").filter(Boolean).length >= 2) {
    return {
      raw,
      normalized,
      detectedLang,
      action: "ai_search",
      searchQuery: raw,
      displayLabel: isEn ? `Searching: "${raw}"` : `Έξυπνη αναζήτηση: «${raw}»`,
    };
  }

  return {
    raw,
    normalized,
    detectedLang,
    action: "search_stations",
    searchQuery: cleanedFreeform || raw,
    displayLabel: isEn
      ? `Searching station: "${cleanedFreeform || raw}"`
      : `Αναζήτηση σταθμού: «${cleanedFreeform || raw}»`,
  };
}
