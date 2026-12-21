// What a check line came to, for its row and its trend: the engine's own number (Metric) or value (Fact) where there is
// one, else the number its sentence names, and only when that is unmistakable ("Server answers in 210 ms").
import type { I18n } from "../i18n/t";
import type { Fact, Metric } from "./summary";

export interface Value {
  /** what a trend compares; absent when the value is words or a date */
  n?: number;
  /** values with the same unit can be compared */
  unit: string;
  /** as the engine wrote it; absent for a metric, which valueText() formats in the app's language */
  text?: string;
  fact?: Fact;
}

/** A number with a unit, or a score out of 100 ("no 100" in Latvian). */
const MEASURE = /(?<![\d.,])(\d+(?:[.,]\d+)?)\s?(ms|s|kB|KB|MB|GB|%|days?|dien\p{L}*)(?![\p{L}\d])|(?<![\d.,])(\d{1,3})\s(?:out of|no)\s100(?!\d)/gu;

export function parseValue(titles: string[]): Value | undefined {
  if (titles.length !== 1) return undefined;
  const found = [...titles[0]!.matchAll(MEASURE)];
  if (found.length !== 1) return undefined;
  const [text, n, unit, score] = found[0]!;
  if (score) return { n: Number(score), unit: "score", text: `${score} / 100` };
  // "1,234 ms" is a thousand in English and one and a bit in Latvian.
  if (/,\d{3}$/.test(n!)) return undefined;
  return { n: Number(n!.replace(",", ".")), unit: /^d/.test(unit!) ? "day" : unit!, text };
}

export const metricValue = (m: Metric): Value => ({ n: m.value, unit: m.id });

export const isScore = (id: string) => id.startsWith("score");

/** The app's language and its texts. */
type Words = Pick<I18n, "t" | "locale">;

/** "3 of 5" is compared as a share, because the total changes too. */
export function factValue(fact: Fact): Value {
  if (fact.kind === "count") return { n: fact.of ? fact.n / fact.of : fact.n, unit: fact.of ? "share" : "count", fact };
  return "n" in fact ? { n: fact.n, unit: fact.kind, fact } : { unit: fact.kind, fact };
}

/** A longer list of names shows the first one and how many more; the opened row has the engine's sentence. */
const LIST = 32;

function factText(f: Fact, { t, locale }: Words): string {
  const num = (v: number, o: Intl.NumberFormatOptions = {}) => new Intl.NumberFormat(locale, o).format(v);
  const day = (iso: string) => {
    const at = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    return Number.isNaN(at.getTime()) ? iso : new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(at);
  };
  switch (f.kind) {
    case "count": {
      const n = f.of === undefined ? num(f.n) : t("value.of", { n: num(f.n), total: num(f.of) });
      return f.last ? `${n} · ${day(f.last)}` : n;
    }
    case "missing":
      return t("value.missing", { n: num(f.n) });
    case "lengths":
      return t("value.lengths", { title: num(f.title), description: num(f.description) });
    case "ms":
      return num(f.n, { style: "unit", unit: "millisecond", unitDisplay: "short", maximumFractionDigits: 0 });
    case "days":
      return num(f.n, { style: "unit", unit: "day", unitDisplay: "long" });
    case "px":
      return `${num(f.n)} px`;
    case "percent":
      return num(f.n / 100, { style: "percent" });
    case "eur":
      return num(f.n, { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(f.n) ? 0 : 2 });
    case "date":
      return day(f.text);
    case "lang":
      try {
        return new Intl.DisplayNames([locale], { type: "language" }).of(f.text.replace("_", "-")) ?? f.text;
      } catch {
        return f.text; // the page declares something that isn't a language code
      }
    case "names": {
      const all = f.names.join(", ");
      return all.length <= LIST ? all : `${f.names[0]}${f.names.length > 1 ? ` +${num(f.names.length - 1)}` : ""}`;
    }
    case "text":
      return f.text;
  }
}

export function valueText({ n = 0, unit, text, fact }: Value, words: Words): string {
  if (fact) return factText(fact, words);
  if (text) return text;
  const { locale } = words;
  const f = (v: number, o: Intl.NumberFormatOptions = {}) => new Intl.NumberFormat(locale, o).format(v);
  const of = (v: number, u: string, digits: number) => f(v, { style: "unit", unit: u, unitDisplay: "short", maximumFractionDigits: digits });
  if (isScore(unit)) return `${f(n)} / ${f(100)}`;
  if (unit === "lcp") return of(n / 1000, "second", 1);
  if (unit === "tbt") return of(n, "millisecond", 0);
  if (unit === "cls") return f(n, { maximumFractionDigits: 2 });
  if (unit === "weight") return of(n / 1e6, "megabyte", 1);
  if (unit === "cert-days") return f(n, { style: "unit", unit: "day", unitDisplay: "long" });
  return f(n);
}

/** How many of the newest values a trend shows. */
const TREND = 10;

/** The numbers of a line's results (newest first) for its trend, oldest first; empty when there is nothing to compare. */
export function trend(values: (Value | undefined)[]): number[] {
  const unit = values.find((v) => v?.n !== undefined)?.unit;
  const out = values.flatMap((v) => (v?.n !== undefined && v.unit === unit ? [v.n] : [])).slice(0, TREND).reverse();
  return out.length > 1 ? out : [];
}
