// Comparing the store with up to three others: the limits, and which lines they have in order and the store doesn't.
// Pure, so the browser and the tests can use it; the database part is compare.server.ts.
import checks from "../data/checks.json";
import { urgency } from "./relevant";
import type { Row } from "./rows";
import type { SectionBoard } from "./scans.server";
import { linesOf } from "./score";

export const MAX_COMPETITORS = 3;
/** Scans of other stores a shop can start in 24 hours. */
export const COMPARES_PER_DAY = 6;

export interface Competitor {
  domain: string;
  status: "queued" | "running" | "done" | "failed";
  /** when the newest finished scan was measured; null before the first */
  at: string | null;
  total: number | null;
  groups: Record<string, number | null>;
  /** lines ("<section>/<item>") it has in order */
  passed: string[];
}

export interface Comparison {
  competitors: Competitor[];
  /** scans of other stores left today */
  left: number;
}

/** Every line of a result that is in order. */
export const passedIn = (board: SectionBoard): string[] =>
  checks.sections.flatMap(({ slug }) => [...linesOf(slug, board.history[slug] ?? [])].filter(([, row]) => row.state === "pass").map(([item]) => item));

export interface Behind {
  slug: string;
  row: Row;
  /** the stores that have it in order */
  hosts: string[];
}

/** The store's problems and warnings on lines that another store has in order: problems first, then by what matters most. */
export function behind(board: SectionBoard, others: Pick<Competitor, "domain" | "passed">[]): Behind[] {
  const all = checks.sections.flatMap(({ slug }) =>
    [...linesOf(slug, board.history[slug] ?? [])].flatMap(([item, row]): Behind[] => {
      const hosts = row.state === "pass" ? [] : others.filter((o) => o.passed.includes(item)).map((o) => o.domain);
      return hosts.length ? [{ slug, row, hosts }] : [];
    }),
  );
  const bad = (b: Behind) => (b.row.state === "problem" ? 0 : 1);
  return all.sort((a, b) => bad(a) - bad(b) || urgency(a.row.item) - urgency(b.row.item));
}
