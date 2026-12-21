// The report sections as the app knows them (data/checks.json, from kautkata.com), and which of them a scan can measure.
import checks from "../data/checks.json";

/** Sections the engine doesn't measure yet: listed, never offered as "Check only this". */
export const UNMEASURED = new Set(["backlinks"]);

export const SECTION_SLUGS: string[] = checks.sections.map((s) => s.slug);
export const isMeasured = (slug: unknown): slug is string => typeof slug === "string" && SECTION_SLUGS.includes(slug) && !UNMEASURED.has(slug);

/** Scan.sections (comma-separated slugs, null = full scan) → list, or null for a full scan. */
export const parseSections = (s: string | null | undefined): string[] | null => (s ? s.split(",").filter(Boolean) : null);
