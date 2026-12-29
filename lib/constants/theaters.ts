export interface TheatricalMovie {
    id: string;
    title: string;
    posterUrl: string;
    rating: number;
    year: number;
    releaseDate: string;
    originalLanguage: string;
    popularity?: number;
}

export interface TheatricalLanguageOption {
    code: string;
    label: string;
}

export interface TheatricalCountryOption {
    code: string;
    name: string;
    languages: string[];
}

export const DEFAULT_THEATRICAL_COUNTRY_CODE = "IN";
export const THEATRICAL_COUNTRY_STORAGE_KEY = "cinepotato_theatrical_country_v1";

export const COUNTRY_LANGUAGES: Record<string, string[]> = {
    IN: ["ta", "en", "hi", "te", "ml", "kn"],
    CN: ["zh", "en"],
    HK: ["cn", "zh", "en"],
    TW: ["zh", "en"],
    US: ["en", "es"],
    CA: ["en", "fr"],
    JP: ["ja", "en"],
    KR: ["ko", "en"],
    FR: ["fr", "en"],
    DE: ["de", "en"],
    ES: ["es", "en"],
    IT: ["it", "en"],
    PT: ["pt", "en"],
    BR: ["pt", "en"],
    MX: ["es", "en"],
    AR: ["es", "en"],
    RU: ["ru", "en"],
    TR: ["tr", "en"],
    TH: ["th", "en"],
    ID: ["id", "en"],
    MY: ["ms", "zh", "ta", "en"],
    SG: ["en", "zh", "ta", "ms"],
    PH: ["tl", "en"],
    VN: ["vi", "en"],
    AE: ["en", "ar", "hi", "ml"],
    SA: ["ar", "en"],
    EG: ["ar", "en"],
    NL: ["nl", "en"],
    SE: ["sv", "en"],
    NO: ["no", "en"],
    DK: ["da", "en"],
    FI: ["fi", "en"],
    PL: ["pl", "en"],
    IR: ["fa", "en"],
    IL: ["he", "en"],
    BE: ["fr", "nl", "en"],
    CH: ["de", "fr", "it", "en"],
    LK: ["si", "ta", "en"],
    NP: ["ne", "hi", "en"],
    BD: ["bn", "hi", "en"],
    PK: ["ur", "en"],
};

export const LANGUAGE_LABELS: Record<string, string> = {
    ta: "Tamil",
    en: "English",
    hi: "Hindi",
    te: "Telugu",
    ml: "Malayalam",
    kn: "Kannada",
    bn: "Bengali",
    mr: "Marathi",
    gu: "Gujarati",
    pa: "Punjabi",
    ur: "Urdu",
    si: "Sinhala",
    ne: "Nepali",
    ja: "Japanese",
    ko: "Korean",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    ru: "Russian",
    tr: "Turkish",
    zh: "Mandarin",
    cn: "Cantonese",
    ms: "Malay",
    ar: "Arabic",
    th: "Thai",
    id: "Indonesian",
    tl: "Filipino",
    vi: "Vietnamese",
    nl: "Dutch",
    sv: "Swedish",
    no: "Norwegian",
    da: "Danish",
    fi: "Finnish",
    pl: "Polish",
    fa: "Persian",
    he: "Hebrew",
};

export const FALLBACK_THEATRICAL_COUNTRIES: TheatricalCountryOption[] = [
    { code: "AU", name: "Australia", languages: ["en"] },
    { code: "BR", name: "Brazil", languages: COUNTRY_LANGUAGES.BR },
    { code: "CA", name: "Canada", languages: COUNTRY_LANGUAGES.CA },
    { code: "CN", name: "China", languages: COUNTRY_LANGUAGES.CN },
    { code: "FR", name: "France", languages: COUNTRY_LANGUAGES.FR },
    { code: "DE", name: "Germany", languages: COUNTRY_LANGUAGES.DE },
    { code: "HK", name: "Hong Kong", languages: COUNTRY_LANGUAGES.HK },
    { code: "IN", name: "India", languages: COUNTRY_LANGUAGES.IN },
    { code: "ID", name: "Indonesia", languages: COUNTRY_LANGUAGES.ID },
    { code: "IT", name: "Italy", languages: COUNTRY_LANGUAGES.IT },
    { code: "JP", name: "Japan", languages: COUNTRY_LANGUAGES.JP },
    { code: "MY", name: "Malaysia", languages: COUNTRY_LANGUAGES.MY },
    { code: "MX", name: "Mexico", languages: COUNTRY_LANGUAGES.MX },
    { code: "SG", name: "Singapore", languages: COUNTRY_LANGUAGES.SG },
    { code: "KR", name: "South Korea", languages: COUNTRY_LANGUAGES.KR },
    { code: "ES", name: "Spain", languages: COUNTRY_LANGUAGES.ES },
    { code: "TW", name: "Taiwan", languages: COUNTRY_LANGUAGES.TW },
    { code: "TH", name: "Thailand", languages: COUNTRY_LANGUAGES.TH },
    { code: "TR", name: "Turkey", languages: COUNTRY_LANGUAGES.TR },
    { code: "AE", name: "United Arab Emirates", languages: COUNTRY_LANGUAGES.AE },
    { code: "GB", name: "United Kingdom", languages: ["en"] },
    { code: "US", name: "United States", languages: COUNTRY_LANGUAGES.US },
];

export function getLanguageLabel(code: string): string {
    return LANGUAGE_LABELS[code.toLowerCase()] || code.toUpperCase();
}

export function getLanguagesForCountry(code: string): TheatricalLanguageOption[] {
    const langs = COUNTRY_LANGUAGES[code.toUpperCase()] || [];
    if (langs.length <= 1) return [];
    return [
        { code: "all", label: "All" },
        ...langs.map((lang) => ({
            code: lang,
            label: getLanguageLabel(lang),
        })),
    ];
}
