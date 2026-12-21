// The pages a merchant adds to a scan (the "Pages to check" window): up to PICKED_MAX addresses on the store's own site,
// kept as paths. The home page is always checked, so "/" is left out. The engine reads them as `--pages`
// (engine/src/report/sample.ts pickedPages), opens each, and measures its speed.

export const PICKED_MAX = 5;

/** One address per line: a path (/products/hat) or a full address on one of the store's own domains. */
export function parsePages(text: string, hosts: string[]): { pages: string[]; bad: string[]; tooMany: boolean } {
  // A site at a path (user.wixsite.com/site): its host, and the path its pages are under.
  const own = new Set(hosts.map((h) => h.toLowerCase().replace(/^www\./, "").replace(/\/.*$/, "")));
  const base = (hosts[0] ?? "").match(/\/.*$/)?.[0].replace(/\/+$/, "") ?? "";
  const pages: string[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/[\n\r]+/)) {
    const s = raw.trim();
    if (!s) continue;
    let u: URL;
    try {
      if (/^[a-z][a-z\d+.-]*:/i.test(s) && !/^https?:\/\//i.test(s)) throw new Error("scheme");
      u = /^https?:\/\//i.test(s) ? new URL(s) : /^[\w-]+(\.[\w-]+)+\//.test(s) ? new URL(`https://${s}`) : new URL(s.startsWith("/") ? s : `/${s}`, "https://store.invalid");
    } catch {
      bad.push(s);
      continue;
    }
    if (u.hostname !== "store.invalid" && !own.has(u.hostname.toLowerCase().replace(/^www\./, ""))) {
      bad.push(s);
      continue;
    }
    const rel = u.hostname === "store.invalid";
    const path = `${rel && base && !u.pathname.startsWith(`${base}/`) && u.pathname !== base ? base : ""}${u.pathname}${u.search}`;
    if (base && !rel && !(u.pathname === base || u.pathname.startsWith(`${base}/`))) {
      bad.push(s);
      continue;
    }
    if (path === "/" || path === base || path === `${base}/` || pages.includes(path)) continue;
    pages.push(path);
  }
  return { pages: pages.slice(0, PICKED_MAX), bad, tooMany: pages.length > PICKED_MAX };
}

/** Stored as one path per line (Scan.pages, ShopSetting.pages). */
export const pagesOf = (stored: string | null | undefined): string[] => (stored ? stored.split("\n").filter(Boolean) : []);
