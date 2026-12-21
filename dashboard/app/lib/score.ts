// The Kautkata score: 0–100 for the store and for each group, and the fixes worth the most points. The rules, as
// kautkata.com/score publishes them:
// - every check line with a result counts: in order = full credit, worth a look = half, a problem = none; lines that only
//   note something, or that don't apply, don't count;
// - a line weighs 3 if it stops a sale, breaks a law or loses mail, 2 for the rest of the "fix first" list, 1 otherwise
//   (relevant.ts FIRST);
// - a group's score is its lines' credit over their weight; the store's is the same over all lines, so a fix is worth the
//   same points whichever group it is in.
import checks from "../data/checks.json";
import { HEAVY, urgency } from "./relevant";
import { rowsOf, type Row } from "./rows";
import type { SectionBoard, SectionRun } from "./scans.server";

const CREDIT: Partial<Record<Row["state"], number>> = { pass: 1, warn: 0.5, problem: 0 };

export const weightOf = (item: string) => {
  const u = urgency(item);
  return u < HEAVY ? 3 : u < urgency(null) ? 2 : 1;
};

export interface Gain {
  slug: string;
  group: string;
  /** whole points the store's score would gain */
  points: number;
  row: Row;
}

export interface Score {
  /** null before the first result */
  total: number | null;
  groups: Record<string, number | null>;
  /** biggest first */
  gains: Gain[];
}

/** The lines of a section that count, each with one state: its worst row, which is also the row shown for it. */
export function linesOf(slug: string, runs: SectionRun[]): Map<string, Row> {
  const lines = new Map<string, Row>();
  for (const row of rowsOf(slug, runs[0], runs)) {
    if (row.fixed || !row.item || CREDIT[row.state] === undefined) continue;
    const had = lines.get(row.item);
    if (!had || CREDIT[row.state]! < CREDIT[had.state]!) lines.set(row.item, row);
  }
  return lines;
}

export function scoreOf(board: SectionBoard): Score {
  const per: Record<string, { got: number; of: number; open: { slug: string; w: number; credit: number; row: Row }[] }> = {};
  for (const { slug, group } of checks.sections) {
    const runs = board.history[slug] ?? [];
    if (!runs[0] || runs[0].status === "skipped") continue;
    const lines = linesOf(slug, runs);
    const g = (per[group] ??= { got: 0, of: 0, open: [] });
    for (const [item, row] of lines) {
      const w = weightOf(item), credit = CREDIT[row.state]!;
      g.got += w * credit;
      g.of += w;
      if (credit < 1) g.open.push({ slug, w, credit, row });
    }
  }
  const groups: Record<string, number | null> = {};
  for (const { id } of checks.groups) groups[id] = per[id]?.of ? Math.round((100 * per[id]!.got) / per[id]!.of) : null;
  const got = Object.values(per).reduce((a, g) => a + g.got, 0), of = Object.values(per).reduce((a, g) => a + g.of, 0);
  const total = of ? Math.round((100 * got) / of) : null;
  const gains = Object.entries(per)
    .flatMap(([group, g]) => g.open.map((o) => ({ slug: o.slug, group, row: o.row, exact: (100 * o.w * (1 - o.credit)) / of })))
    .sort((a, b) => b.exact - a.exact || urgency(a.row.item) - urgency(b.row.item))
    .map(({ exact, ...x }) => ({ ...x, points: Math.max(1, Math.round(exact)) }));
  return { total, groups, gains };
}
