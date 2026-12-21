// The board seen by group: what the dashboard counts, and the past scans.
import checks from "../data/checks.json";
import type { SectionBoard, SectionRun } from "./scans.server";

export const sectionsOf = (group: string) => checks.sections.filter((s) => s.group === group);

/** Problems and warnings found, and how many sections are in order. */
export interface Tally {
  problems: number;
  warnings: number;
  ok: number;
}

export const tally = (results: Pick<SectionRun, "status" | "problems" | "warnings">[]): Tally => ({
  problems: results.reduce((n, r) => n + r.problems, 0),
  warnings: results.reduce((n, r) => n + r.warnings, 0),
  ok: results.filter((r) => r.status === "pass").length,
});

/** The newest results of a group's sections; empty before the first scan. */
export const latestOf = (board: SectionBoard, group: string) => sectionsOf(group).flatMap((s) => board.latest[s.slug] ?? []);

/** One past scan: what each section it measured came to. only: the section of a "Check only this". */
export interface GroupRun {
  at: string;
  only: string | null;
  results: Record<string, SectionRun>;
}

/** A group's scans, or with null the whole store's, newest first. */
export function runsOf(board: SectionBoard, group: string | null, max = 10): GroupRun[] {
  const runs = new Map<string, GroupRun>();
  for (const { slug } of group ? sectionsOf(group) : checks.sections)
    for (const r of board.history[slug] ?? []) {
      const run = runs.get(r.at) ?? { at: r.at, only: r.only ? slug : null, results: {} };
      run.results[slug] = r;
      runs.set(r.at, run);
    }
  return [...runs.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, max);
}

/**
 * How a group's totals changed since each section's result before the one shown (the newest, or with `at` the one of that
 * scan). Only sections that have both count, so a section checked for the first time doesn't look like new problems.
 * null: nothing to compare with yet.
 */
export function change(board: SectionBoard, group: string, at: string | null): Tally | null {
  const now: SectionRun[] = [], before: SectionRun[] = [];
  for (const { slug } of sectionsOf(group)) {
    const h = board.history[slug] ?? [];
    const i = at ? h.findIndex((r) => r.at === at) : 0;
    if (i < 0 || !h[i] || !h[i + 1]) continue;
    now.push(h[i]!);
    before.push(h[i + 1]!);
  }
  if (!now.length) return null;
  const a = tally(now), b = tally(before);
  return { problems: a.problems - b.problems, warnings: a.warnings - b.warnings, ok: a.ok - b.ok };
}
