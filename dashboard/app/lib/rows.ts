// A section's result as rows, one per thing to know: its numbers, the findings without one, what was fixed, and the lines
// with nothing wrong. A finding about a number the engine also gave as a Metric is that number's row, not another one.
import checks from "../data/checks.json";
import { FACT_LINES } from "./fact-lines";
import { ageOf, fixedIn, lineHistory, quietLines, type FindingAge, type Line, type Look } from "./finding-history";
import { urgency } from "./relevant";
import type { SectionBoard, SectionRun } from "./scans.server";
import type { Finding } from "./summary";
import { factValue, metricValue, parseValue, type Value } from "./values";

export interface RowLook extends Look {
  value?: Value;
}

export interface Row {
  key: string;
  /** "<section>/<item>": the line it belongs to, for its explanation */
  item: string | null;
  state: Finding["status"] | Line["state"];
  /** the number's id, when the row is one (its name is metric.<id>; a section's plain "score" has the line's name) */
  metric?: string;
  finding?: Finding;
  age?: FindingAge;
  fixed?: boolean;
  value?: Value;
  /** the line has a value, but this result came without it (older scans) */
  noValue?: boolean;
  /** what the engine said on a line with nothing wrong */
  said: string[];
  /** every result that says something about it, newest first */
  looks: RowLook[];
}

/** Number → its check line, and the engine's findings that are about nothing but that number. */
const METRIC: Record<string, { item: string; findings?: RegExp }> = {
  "score-mobile": { item: "speed/performance-score", findings: /^speed\.score-/ },
  "score-desktop": { item: "speed/performance-score", findings: /^speed\.score-/ },
  lcp: { item: "speed/lcp", findings: /^speed\.lcp-/ },
  cls: { item: "speed/cls", findings: /^speed\.cls-/ },
  tbt: { item: "speed/tbt", findings: /^speed\.tbt-/ },
  weight: { item: "speed/page-weight", findings: /^speed\.page-/ },
  requests: { item: "speed/requests-by-type" },
  "cert-days": { item: "https/days-left", findings: /^https\.cert-expir/ },
};
const SCORE: Record<string, string> = { accessibility: "accessibility/accessibility-score", "best-practices": "best-practices/best-practices-score", "search-engines": "search-engines/lighthouse-seo" };
const NUMBERS = new Set([...Object.values(METRIC).map((m) => m.item), ...Object.values(SCORE)]);
const aboutMetric = (slug: string, id: string) =>
  id === "score" && SCORE[slug] ? { item: SCORE[slug]!, findings: new RegExp(`^${slug}\\.score-`) } : METRIC[id];

const isLighthouse = (f: Finding) => f.id.startsWith("lighthouse.");

/** Lines whose findings can be about something else than the line's value (one file of twelve, the robots.txt and not the
 *  sitemap's addresses, a broken icon beside a good one, another host's TLS). Their findings keep their sentence. */
const APART = new Set(["standard-files/per-file-advice", "search-engines/sitemap-robots", "best-practices/favicon", "https/old-tls-off"]);

/** The value the result has for a finding's line: only a number, and only when the line has no other finding. */
function valueOfFinding(f: Finding, r: SectionRun | undefined): Value | undefined {
  const fact = f.item && !isLighthouse(f) && !APART.has(f.item) ? r?.facts?.[f.item] : undefined;
  const value = fact && (r?.findings ?? []).filter((x) => x.item === f.item).length <= 1 ? factValue(fact) : undefined;
  return value?.n === undefined ? undefined : value;
}

/** f: the finding the looks follow; without it they are the whole line's. */
const withValues = (looks: Look[], runs: SectionRun[], item: string | null, f?: Finding): RowLook[] =>
  looks.filter((l) => l.state !== "unknown").map((l) => {
    const r = runs.find((x) => x.at === l.at);
    const fact = item ? r?.facts?.[item] : undefined;
    const value = f ? valueOfFinding(f, r) : fact && factValue(fact);
    return { ...l, value: value ?? (f && isLighthouse(f) ? undefined : parseValue(l.values)) };
  });

const ORDER: Row["state"][] = ["problem", "warn"];

/** runs: the section's results, newest first; r: the one shown; undefined before the first. */
export function rowsOf(slug: string, r: SectionRun | undefined, runs: SectionRun[]): Row[] {
  const findings = r?.findings ?? [];
  const own = new Set<Finding>();
  const items = new Set<string>();
  const at = r?.at ?? "";
  const numbers = (r?.metrics ?? []).flatMap((m): Row[] => {
    const about = aboutMetric(slug, m.id);
    if (!about) return [];
    items.add(about.item);
    const mine = about.findings ? findings.filter((f) => about.findings!.test(f.id)) : [];
    // The phone's and the desktop's score have the same kind of finding; its sentence names the number.
    const finding = mine.length > 1 || m.id.startsWith("score-") ? mine.find((f) => f.title.includes(String(m.value))) : mine[0];
    mine.forEach((f) => own.add(f));
    const looks = runs.flatMap((x): RowLook[] => {
      const then = x.metrics?.find((y) => y.id === m.id);
      return then ? [{ at: x.at, only: x.only, state: then.status === "ok" ? "pass" : then.status === "info" ? "none" : then.status, values: [], value: metricValue(then) }] : [];
    });
    return [{ key: `metric-${m.id}`, item: about.item, state: m.status === "ok" ? "pass" : m.status === "info" ? "none" : m.status, metric: m.id, finding, age: finding && ageOf(finding, runs, at), value: metricValue(m), said: [], looks }];
  });
  const rest = findings.filter((f) => !own.has(f)).map((f, i): Row => ({
    key: `${f.id}-${i}`, item: f.item, state: f.status, finding: f, age: ageOf(f, runs, at), said: [],
    value: valueOfFinding(f, r) ?? (isLighthouse(f) ? undefined : parseValue([f.title])), looks: withValues(lineHistory(runs, f.item, f, at), runs, f.item, f),
  }));
  const before = runs[runs.findIndex((x) => x.at === at) + 1];
  const fixed = r && before ? fixedIn(runs, at).filter((f) => !(r.metrics ?? []).some((m) => aboutMetric(slug, m.id)?.findings?.test(f.id))) : [];
  const gone = fixed.map((f, i): Row => ({ key: `fixed-${f.id}-${i}`, item: f.item, state: "pass", fixed: true, finding: f, said: [], looks: withValues(lineHistory(runs, f.item, f, before!.at), runs, f.item, f) }));
  const quiet = quietLines(slug, r, [...findings, ...fixed]).filter((l) => !items.has(l.item)).map((l): Row => {
    const said = (l.state !== "na" && r?.values?.[l.item]) || [];
    const fact = l.state === "none" || l.state === "pass" ? r?.facts?.[l.item] : undefined;
    const value = fact ? factValue(fact) : parseValue(said);
    const noValue = !value && (l.state === "none" || l.state === "pass") && (NUMBERS.has(l.item) || (!r?.facts && FACT_LINES.has(l.item)));
    return { key: l.item, item: l.item, state: l.state, said, value, noValue, looks: l.state === "na" ? [] : withValues(lineHistory(runs, l.item), runs, l.item) };
  });
  const open = [...numbers, ...rest];
  return [
    ...ORDER.flatMap((s) => open.filter((x) => x.state === s)),
    ...gone,
    ...open.filter((x) => !ORDER.includes(x.state)),
    ...quiet,
  ];
}

/** The newest results' problems and warnings of the whole store, in the order to fix them. */
export function fixFirst(board: SectionBoard): (Row & { slug: string; group: string })[] {
  const all = checks.sections.flatMap(({ slug, group }) => {
    const runs = board.history[slug] ?? [];
    return rowsOf(slug, runs[0], runs).map((row) => ({ ...row, key: `${slug} ${row.key}`, slug, group }));
  });
  return ORDER.flatMap((s) => all.filter((x) => x.state === s).sort((a, b) => urgency(a.item) - urgency(b.item)));
}
