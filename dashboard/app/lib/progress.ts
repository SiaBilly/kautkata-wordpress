// Scan progress, computed by the runner from the engine's log and shown on the dashboard.
// The engine logs "  <step>: <seconds> s" when each step finishes (engine/src/report/collect.ts `timed`).
// "Strukturētie dati" is logged only when the page has structured data; a scan without it ends one step short.

/** Engine step (Latvian, as logged) → English label, typical seconds, and the kautkata section it feeds.
 *  Order = usual finishing order. */
export const STEPS: [lv: string, en: string, secs: number, section: string][] = [
  ["HTTP ķēdes", "Addresses and redirects", 3, "redirects"],
  ["TLS", "Certificates", 4, "https"],
  ["DNS", "DNS", 3, "dns"],
  ["HSTS preload", "HSTS preload list", 1, "security-headers"],
  ["Wayback", "Site history", 3, "hosting"],
  ["Green Web", "Green hosting", 1, "hosting"],
  ["Tīkls (RIPEstat)", "Network", 7, "hosting"],
  ["Pasta serveri (STARTTLS)", "Mail servers", 2, "email"],
  ["Pārlūks", "Browser visit", 10, "privacy"],
  ["Faili", "Standard files", 1, "standard-files"],
  ["AI aģentu saskarnes", "AI interfaces", 1, "ai"],
  ["Ikona", "Icons", 1, "social-sharing"],
  ["Lapu karte", "Sitemap", 1, "search-engines"],
  ["Lapas no lapu kartes", "Collections, products and blog posts", 20, "search-engines"],
  ["Saites sākumlapā", "Links on the home page", 2, "broken-links"],
  ["Rekvizīti", "Business details", 1, "business-details"],
  ["Strukturētie dati", "Structured data", 2, "search-engines"],
  ["Produkta lapa", "Product page", 2, "search-engines"],
  ["Pēc „Noraidīt”", "After “Reject”", 5, "privacy"],
  ["Aizmirstie apakšdomēni", "Forgotten subdomains", 5, "dns"],
  ["Lighthouse telefons", "Speed test, phone", 15, "speed"],
  ["Lighthouse dators", "Speed test, desktop", 12, "accessibility"],
  ["Lighthouse citas lapas", "Speed test, other pages", 25, "speed"],
];

/** "Check only this": the engine steps a check of one section runs, after the first one (the address), which always runs.
 *  The engine decides it (engine/src/report/needs.ts); its test/needs.test.ts fails when this list differs. */
export const SECTION_STEPS: Record<string, string[]> = {
  "redirects": [],
  "https": ["TLS", "HSTS preload"],
  "dns": ["DNS", "Wayback", "Aizmirstie apakšdomēni"],
  "hosting": ["DNS", "Tīkls (RIPEstat)", "Green Web"],
  "email": ["DNS", "Pasta serveri (STARTTLS)"],
  "speed": ["Pārlūks", "Produkta lapa", "Lighthouse telefons", "Lighthouse dators", "Lighthouse citas lapas"],
  "accessibility": ["Pārlūks", "Faili", "Lighthouse telefons"],
  "best-practices": ["Pārlūks", "Ikona", "Lighthouse telefons"],
  "broken-links": ["Pārlūks", "Saites sākumlapā"],
  "security-headers": [],
  "privacy": ["Pārlūks", "Pēc „Noraidīt”", "Faili"],
  "business-details": ["Pārlūks", "Faili", "Rekvizīti"],
  "selling-online": ["Pārlūks", "Faili", "Rekvizīti"],
  "search-engines": ["Pārlūks", "Faili", "Lapu karte", "Lapas no lapu kartes", "Produkta lapa", "Strukturētie dati", "Lighthouse telefons"],
  "social-sharing": ["Pārlūks", "Produkta lapa"],
  "standard-files": ["Pārlūks", "Faili"],
  "ai": ["Pārlūks", "Faili", "AI aģentu saskarnes"],
  "catalog": [],
};

/** The steps a scan of these sections runs (null: a full scan). */
export function stepsFor(sections: string[] | null): typeof STEPS {
  if (!sections?.length || sections.some((s) => !SECTION_STEPS[s])) return STEPS;
  const run = new Set(sections.flatMap((s) => SECTION_STEPS[s]!));
  return STEPS.filter(([lv], i) => i === 0 || run.has(lv));
}

export interface Progress {
  done: number;
  total: number;
  /** English label of the last finished step */
  last: string | null;
  /** estimated seconds left, null until one step has finished */
  left: number | null;
}

const LINE = /^\s+(.+): ([\d.]+) s$/;

/** Progress from the engine's log so far and the seconds since it started. */
export function progressOf(log: string, elapsed: number, steps = STEPS): Progress {
  const finished = new Set<string>();
  let last: string | null = null;
  for (const line of log.split("\n")) {
    const m = LINE.exec(line);
    const step = m && steps.find(([lv]) => lv === m[1]);
    if (step) { finished.add(step[0]); last = step[1]; }
  }
  const total = steps.length;
  if (!finished.size) return { done: 0, total, last: null, left: null };
  const typical = steps.reduce((n, s) => n + s[2], 0);
  const doneTypical = steps.filter(([lv]) => finished.has(lv)).reduce((n, s) => n + s[2], 0);
  const pace = elapsed / Math.max(doneTypical, 1); // > 1: this store is slower than usual
  const left = Math.max(0, Math.round((typical - doneTypical) * Math.min(Math.max(pace, 0.5), 4)));
  return { done: finished.size, total, last, left };
}

/** The step being measured now: the one after the last finished step, among those this scan runs. */
export function currentStep(last: string | null, sections: string[] | null = null): { label: string; section: string } {
  const steps = stepsFor(sections);
  const i = last === null ? -1 : steps.findIndex((s) => s[1] === last);
  const s = steps[Math.min(i + 1, steps.length - 1)]!;
  return { label: s[1], section: s[3] };
}

/** The section being measured now. */
export const currentSection = (last: string | null) => currentStep(last).section;
