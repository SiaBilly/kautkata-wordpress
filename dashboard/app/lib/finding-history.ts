// One finding's history across a section's results: what its badge says, and what is gone since the result before.
// And the section's check lines with nothing wrong.
import checks from "../data/checks.json";
import { doesNotApply } from "./relevant";
import type { SectionRun } from "./scans.server";
import type { Finding } from "./summary";

/**
 * broken: the engine found its check line in order right before it appeared; at: the first result that has it since.
 * new: not in the result before. back: gone in the result before, but there earlier. since: the oldest result of the
 * unbroken row that has it. null: nothing to compare with.
 */
export type FindingAge = { kind: "new" | "back" } | { kind: "since" | "broken"; at: string } | null;

/** What a result found; null when it kept only the totals (before 2026-12-15), so nothing can be said about it. */
const found = (r: SectionRun): Finding[] | null => r.findings ?? (r.status === "pass" ? [] : null);

/** Titles hold measured numbers ("668 requests"), which change from scan to scan. */
const words = (f: Finding) => f.title.replace(/[\d.,]+/g, "#");

/**
 * The same finding in another result. The id decides; where one id is there more than once (one per standard file), the
 * title does, or the place among them when the title can't (the report language changed).
 */
function same(f: Finding, own: Finding[], other: Finding[]): boolean {
  const mine = own.filter((x) => x.id === f.id), theirs = other.filter((x) => x.id === f.id);
  if (!theirs.length) return false;
  if (mine.length === theirs.length && (mine.length === 1 || !theirs.some((x) => mine.some((y) => words(x) === words(y))))) return true;
  return theirs.some((x) => words(x) === words(f));
}

/** runs: the section's results, newest first; at: the result being shown. */
export function ageOf(f: Finding, runs: SectionRun[], at: string): FindingAge {
  const i = runs.findIndex((r) => r.at === at);
  const own = i < 0 ? null : found(runs[i]!);
  const before = runs.slice(i + 1);
  if (!own || !before.length) return null;
  let since = at;
  for (const [n, r] of before.entries()) {
    const list = found(r);
    if (!list) break;
    if (same(f, own, list)) {
      since = r.at;
      continue;
    }
    if (f.item && r.passed?.includes(f.item)) return { kind: "broken", at: since };
    if (n > 0) break;
    return { kind: before.slice(1).some((x) => same(f, own, found(x) ?? [])) ? "back" : "new" };
  }
  return { kind: "since", at: since };
}

/** Found in the result before the one shown, and not in it any more. */
export function fixedIn(runs: SectionRun[], at: string): Finding[] {
  const i = runs.findIndex((r) => r.at === at);
  const now = runs[i] && found(runs[i]!), before = runs[i + 1] && found(runs[i + 1]!);
  if (!now || !before) return [];
  return before.filter((f) => !same(f, before, now));
}

/**
 * A check line with no problem or warning. pass: the engine found it in order. none: it was looked at and nothing is
 * wrong, but the engine didn't call it in order (it can't always tell, and scans from before 2026-12-16 don't say).
 * unknown: the result kept only totals. never: the section has no result. na: it doesn't apply to this store.
 */
export interface Line {
  item: string;
  state: "pass" | "none" | "unknown" | "never" | "na";
}

/** The section's check lines that no finding in `listed` is about, in the website's order. */
export function quietLines(slug: string, r: Pick<SectionRun, "status" | "findings" | "passed"> | undefined, listed: Finding[]): Line[] {
  const taken = new Set(listed.map((f) => f.item));
  // The per-file findings name robots.txt and the sitemap themselves.
  if (listed.some((f) => f.id === "standard-files.file-issues")) taken.add("standard-files/robots-sitemap");
  return checks.tips
    .filter((tip) => tip.section === slug)
    .map((tip) => `${slug}/${tip.item}`)
    .filter((item) => !taken.has(item))
    .map((item) => ({ item, state: !r ? "never" : doesNotApply(item, listed) ? "na" : r.passed?.includes(item) ? "pass" : r.findings || r.status === "pass" ? "none" : "unknown" }));
}

/** What one result said about one check line. values: the engine's words, with what it measured. */
export interface Look {
  at: string;
  only: boolean;
  state: Finding["status"] | Exclude<Line["state"], "never" | "na">;
  values: string[];
}

/**
 * One check line in all the section's results, newest first. f: follow this finding of the result `at` instead of the
 * whole line, because several findings can be about one line (Lighthouse's, the standard files).
 */
export function lineHistory(runs: SectionRun[], item: string | null, f?: Finding, at?: string): Look[] {
  const own = (f && found(runs.find((r) => r.at === at)!)) || [];
  const onItem = (list: Finding[]) => (item ? list.filter((x) => x.item === item) : []);
  return runs.map((r) => {
    const list = found(r);
    const look = { at: r.at, only: r.only };
    if (!list) return { ...look, state: "unknown", values: [] };
    let hits = onItem(list);
    if (f) {
      const mine = r.at === at ? [f] : list.filter((x) => x.id === f.id && same(f, own, [x]));
      // The line's only finding, then and now: the same thing in another degree (a certificate expiring, then expired).
      hits = mine.length ? mine : hits.length === 1 && onItem(own).length === 1 ? hits : [];
    }
    if (hits.length) return { ...look, state: hits.some((x) => x.status === "problem") ? "problem" : "warn", values: hits.map((x) => x.title) };
    return { ...look, state: item && r.passed?.includes(item) ? "pass" : "none", values: (item && r.values?.[item]) || [] };
  });
}
