// The languages the Shopify admin can be set to (help.shopify.com/en/manual/your-account/languages, read 2026-12-15).
// Shopify sends the admin user's choice as the `locale` parameter when it loads the app.
export interface Locale {
  code: string;
  /** English name, for scripts and translators */
  name: string;
  rtl?: true;
}

export const LOCALES: Locale[] = [
  { code: "en", name: "English" },
  { code: "ar", name: "Arabic", rtl: true },
  { code: "bg", name: "Bulgarian" },
  { code: "bn", name: "Bengali" },
  { code: "ca", name: "Catalan" },
  { code: "cs", name: "Czech" },
  { code: "da", name: "Danish" },
  { code: "de", name: "German" },
  { code: "el", name: "Greek" },
  { code: "es", name: "Spanish" },
  { code: "et", name: "Estonian" },
  { code: "eu", name: "Basque" },
  { code: "fi", name: "Finnish" },
  { code: "fr", name: "French" },
  { code: "gl", name: "Galician" },
  { code: "gu", name: "Gujarati" },
  { code: "he", name: "Hebrew", rtl: true },
  { code: "hi", name: "Hindi" },
  { code: "hr", name: "Croatian" },
  { code: "hu", name: "Hungarian" },
  { code: "id", name: "Indonesian" },
  { code: "it", name: "Italian" },
  { code: "ja", name: "Japanese" },
  { code: "ka", name: "Georgian" },
  { code: "ko", name: "Korean" },
  { code: "lt", name: "Lithuanian" },
  { code: "lv", name: "Latvian" },
  { code: "mr", name: "Marathi" },
  { code: "ms", name: "Malay" },
  { code: "nb", name: "Norwegian (Bokmål)" },
  { code: "nl", name: "Dutch" },
  { code: "pl", name: "Polish" },
  { code: "pt-BR", name: "Portuguese (Brazil)" },
  { code: "pt-PT", name: "Portuguese (Portugal)" },
  { code: "ro", name: "Romanian" },
  { code: "ru", name: "Russian" },
  { code: "sk", name: "Slovak" },
  { code: "sl", name: "Slovenian" },
  { code: "sr", name: "Serbian (Latin)" },
  { code: "sv", name: "Swedish" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
  { code: "th", name: "Thai" },
  { code: "tr", name: "Turkish" },
  { code: "uk", name: "Ukrainian" },
  { code: "ur", name: "Urdu", rtl: true },
  { code: "vi", name: "Vietnamese" },
  { code: "zh-CN", name: "Chinese (Simplified)" },
  { code: "zh-TW", name: "Chinese (Traditional)" },
];

export const DEFAULT_LOCALE = "en";

const BY_CODE = new Map(LOCALES.map((l) => [l.code.toLowerCase(), l.code]));
/** A bare language or a script/region we have no file for, mapped to the file we do have. */
const ALIAS: Record<string, string> = {
  pt: "pt-BR", zh: "zh-CN", "zh-hans": "zh-CN", "zh-sg": "zh-CN", "zh-hant": "zh-TW", "zh-hk": "zh-TW", "zh-mo": "zh-TW",
  no: "nb", nn: "nb", iw: "he", in: "id",
};

/** "fr-CA", "pt_BR", "zh-Hant-TW" … → one of LOCALES' codes, or null. */
export function matchLocale(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const parts = raw.trim().replace(/_/g, "-").toLowerCase().split("-").filter(Boolean);
  for (let n = parts.length; n > 0; n--) {
    const tag = parts.slice(0, n).join("-");
    const hit = BY_CODE.get(tag) ?? ALIAS[tag];
    if (hit) return hit;
  }
  return null;
}

/** First supported language in an Accept-Language header. */
export function fromAcceptLanguage(header: string | null): string | null {
  if (!header) return null;
  const tags = header.split(",").map((p) => {
    const [tag, ...params] = p.trim().split(";");
    const q = params.map((x) => x.trim()).find((x) => x.startsWith("q="));
    return { tag: tag!, q: q ? Number(q.slice(2)) || 0 : 1 };
  });
  for (const { tag } of tags.sort((a, b) => b.q - a.q)) {
    const m = matchLocale(tag);
    if (m) return m;
  }
  return null;
}

export const isRtl = (code: string) => LOCALES.some((l) => l.code === code && l.rtl);

/** Languages the report itself can be written in. Only English while the engine's catalogs are being made. */
export const REPORT_LOCALES = ["en", "lv"] as const;
export type ReportLocale = (typeof REPORT_LOCALES)[number];
export const isReportLocale = (x: unknown): x is ReportLocale => REPORT_LOCALES.includes(x as ReportLocale);
