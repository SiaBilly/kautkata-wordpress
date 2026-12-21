// Which page of the app is open: the dashboard (/app) or one of the four groups (/app/group/use), and a past scan seen
// there (?run=<time>). It lives in the address, so Back works and a group can be linked to. The same pages live under
// /preview.
import type { ShouldRevalidateFunctionArgs } from "react-router";
import checks from "../data/checks.json";

export interface Pane {
  /** null: the dashboard */
  group: string | null;
  /** GroupRun.at of a past scan, null for the newest results */
  run: string | null;
  /** a section's slug: the page opens at its card */
  section?: string;
}

export const isGroup = (id: string | undefined): id is string => checks.groups.some((g) => g.id === id);

/** The address of a page. Everything else in the query stays (Shopify's shop, host, locale). base: /app or /preview. */
export function addressOf(base: string, q: URLSearchParams, { group, run, section }: Pane) {
  const query = new URLSearchParams(q);
  query.delete("run");
  if (run) query.set("run", run);
  const search = query.toString();
  return { pathname: group ? `${base}/group/${group}` : base, search: search && `?${search}`, hash: section ? `#${section}` : "" };
}

/** Opening another page needs nothing from the server: every section is already loaded. */
export function revalidateUnlessPane({ currentUrl, nextUrl, formMethod, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs): boolean {
  const rest = (u: URL) => u.pathname.replace(/\/group\/[^/]+$/, "") + addressOf("", u.searchParams, { group: null, run: null }).search;
  if (!formMethod && currentUrl.href !== nextUrl.href && rest(currentUrl) === rest(nextUrl)) return false;
  return defaultShouldRevalidate;
}
