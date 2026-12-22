export interface SubtitleLanguageOption {
  code: string;
  label: string;
  englishName: string;
  flag: string;
  rtl?: boolean;
  welcome: string;
}

export const SUBTITLE_LANGUAGES: SubtitleLanguageOption[] = [
  {
    code: "el",
    label: "Ελληνικά",
    englishName: "Greek",
    flag: "🇬🇷",
    welcome:
      "Καλωσήρθατε στο Global Spirit 75 · Απολαύστε την αγαπημένη σας μουσική παγκοσμίως",
  },
  {
    code: "en",
    label: "English",
    englishName: "English",
    flag: "🇬🇧",
    welcome:
      "Welcome to Global Spirit 75 · Enjoy your favorite music worldwide",
  },
  {
    code: "de",
    label: "Deutsch",
    englishName: "German",
    flag: "🇩🇪",
    welcome:
      "Willkommen bei Global Spirit 75 · Genieße deine Lieblingsmusik weltweit",
  },
  {
    code: "fr",
    label: "Français",
    englishName: "French",
    flag: "🇫🇷",
    welcome:
      "Bienvenue sur Global Spirit 75 · Profitez de votre musique préférée dans le monde entier",
  },
  {
    code: "es",
    label: "Español",
    englishName: "Spanish",
    flag: "🇪🇸",
    welcome:
      "Bienvenido a Global Spirit 75 · Disfruta de tu música favorita en todo el mundo",
  },
  {
    code: "it",
    label: "Italiano",
    englishName: "Italian",
    flag: "🇮🇹",
    welcome:
      "Benvenuto su Global Spirit 75 · Goditi la tua musica preferita in tutto il mondo",
  },
  {
    code: "pt",
    label: "Português",
    englishName: "Portuguese",
    flag: "🇵🇹",
    welcome:
      "Bem-vindo ao Global Spirit 75 · Desfrute da sua música favorita em todo o mundo",
  },
  {
    code: "nl",
    label: "Nederlands",
    englishName: "Dutch",
    flag: "🇳🇱",
    welcome:
      "Welkom bij Global Spirit 75 · Geniet wereldwijd van je favoriete muziek",
  },
  {
    code: "tr",
    label: "Türkçe",
    englishName: "Turkish",
    flag: "🇹🇷",
    welcome:
      "Global Spirit 75'e hoş geldiniz · En sevdiğiniz müziğin keyfini tüm dünyada çıkarın",
  },
  {
    code: "ru",
    label: "Русский",
    englishName: "Russian",
    flag: "🇷🇺",
    welcome:
      "Добро пожаловать в Global Spirit 75 · Наслаждайтесь любимой музыкой по всему миру",
  },
  {
    code: "ja",
    label: "日本語",
    englishName: "Japanese",
    flag: "🇯🇵",
    welcome:
      "Global Spirit 75へようこそ · 世界中で大好きな音楽をお楽しみください",
  },
  {
    code: "ar",
    label: "العربية",
    englishName: "Arabic",
    flag: "🇸🇦",
    rtl: true,
    welcome:
      "مرحبًا بكم في Global Spirit 75 · استمتعوا بموسيقاكم المفضلة حول العالم",
  },
];

export const ALLOWED_SUBTITLE_LANG_CODES = new Set(
  SUBTITLE_LANGUAGES.map((l) => l.code)
);

export function getSubtitleLanguage(code: string | null | undefined): SubtitleLanguageOption {
  const normalized = (code || "el").toLowerCase().trim();
  return (
    SUBTITLE_LANGUAGES.find((l) => l.code === normalized) || SUBTITLE_LANGUAGES[0]
  );
}

/**
 * Formats ticker subtitle text cleanly, falling back to the exact localized
 * welcome message when there is no live track or spoken subtitle available.
 */
export function buildSubtitleDisplayText(params: {
  langCode: string;
  liveTranscript?: string | null;
  translatedTrack?: string | null;
  originalTrack?: string | null;
}): { text: string; isWelcome: boolean; isLiveSpeech: boolean } {
  const lang = getSubtitleLanguage(params.langCode);
  const live = params.liveTranscript?.trim();
  if (live) {
    return { text: live, isWelcome: false, isLiveSpeech: true };
  }
  const translated = params.translatedTrack?.trim();
  const original = params.originalTrack?.trim();
  if (translated) {
    const showOrig =
      original && original.toLowerCase() !== translated.toLowerCase();
    return {
      text: showOrig ? `${translated}  ·  (${original})` : translated,
      isWelcome: false,
      isLiveSpeech: false,
    };
  }
  if (original) {
    return { text: original, isWelcome: false, isLiveSpeech: false };
  }
  return { text: lang.welcome, isWelcome: true, isLiveSpeech: false };
}

/**
 * Strips common internet-radio promo suffixes (e.g. "- Classic Vinyl on walmradio.com",
 * "[Live]", "(Radio Edit)") so external lyrics search links match the real song.
 */
export function parseTrackQueryForLyrics(rawTitle: string | null | undefined): string {
  if (!rawTitle) return "";
  return String(rawTitle)
    .replace(/\s*[-–—|]\s*[^-–—|]*(?:radio|fm|stream|on\s+\S+\.\S+|http\S+|\.com|\.net|\.org|\.gr)\b.*$/i, "")
    .replace(/\s*\[[^\]]*\]\s*/g, " ")
    .replace(/\s*\((?:official|live|remaster(?:ed)?|radio edit|audio|video|hd|hq)[^)]*\)\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildLyricsSearchUrl(rawTitle: string | null | undefined): string | null {
  const clean = parseTrackQueryForLyrics(rawTitle);
  if (clean.length < 3) return null;
  return `https://www.google.com/search?q=${encodeURIComponent(`${clean} lyrics`)}`;
}
