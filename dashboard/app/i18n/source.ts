// Every English text the app shows, as one flat map: the app's own texts (en.ts), the check names and tips copied
// from kautkata.com (data/checks.json) and the scan step names (lib/progress.ts). Translations use the same keys.
import checks from "../data/checks.json";
import { STEPS } from "../lib/progress";
import { UI } from "./en";

export type Messages = Record<string, string>;

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const groupKey = (id: string) => `group.${id}`;
export const sectionKey = (s: string, f: "title" | "short") => `section.${s}.${f}`;
export const tipKey = (section: string, item: string, f: "name" | "text") => `tip.${section}/${item}.${f}`;
export const stepKey = (enLabel: string) => `step.${slug(enLabel)}`;

export const SOURCE: Messages = {
  ...UI,
  ...Object.fromEntries(checks.groups.map((g) => [groupKey(g.id), g.title])),
  ...Object.fromEntries(checks.sections.flatMap((s) => [[sectionKey(s.slug, "title"), s.title], [sectionKey(s.slug, "short"), s.short]])),
  ...Object.fromEntries(checks.tips.flatMap((t) => [[tipKey(t.section, t.item, "name"), t.name], [tipKey(t.section, t.item, "text"), t.text]])),
  ...Object.fromEntries(STEPS.map(([, en]) => [stepKey(en), en])),
};

/** Short FNV-1a hash of an English text: a translation counts only while its English text is unchanged. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** Plural keys share a base ("results.problemCount") and end in a CLDR category. */
export const PLURAL = /\.(zero|one|two|few|many|other)$/;
export const pluralBase = (k: string) => k.replace(PLURAL, "");

/** The {placeholders} in a text, sorted, for checking a translation keeps them all. */
export const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

/** A translation file: the texts, and per key (per base for plurals) the hash of the English it was made from. */
export interface LocaleFile {
  $src: Record<string, string>;
  msgs: Messages;
}

/** The texts of one language, with English where a translation is missing or was made from older English.
 *  A plural set is taken whole or not at all. */
export function resolve(file: LocaleFile | undefined): Messages {
  if (!file) return SOURCE;
  const out: Messages = { ...SOURCE };
  const fresh = new Set(Object.keys(file.$src).filter((k) => file.$src[k] === stampHash(k)));
  for (const [k, v] of Object.entries(file.msgs)) if (fresh.has(PLURAL.test(k) ? pluralBase(k) : k)) out[k] = v;
  return out;
}

/** All English forms of a plural key joined, so a change to any of them makes the translation stale. */
export function pluralSource(base: string): string {
  return Object.keys(SOURCE).filter((k) => PLURAL.test(k) && pluralBase(k) === base).sort().map((k) => SOURCE[k]).join("\n");
}

/** The stamp of a key in LocaleFile.$src: a plain key, or the base of a plural set. */
export const stampKey = (key: string) => (PLURAL.test(key) ? pluralBase(key) : key);
/** The hash of the English a stamp key stands for. */
export const stampHash = (k: string) => (k in SOURCE ? hash(SOURCE[k]!) : hash(pluralSource(k)));
