// The kautkata.com explanation of each check line, for the "Read more" window. Copied from the website by
// scripts/sync-checks.ts into app/data/help/<code>.json; a language the website has not translated yet has no file
// and gets English. The browser loads its language's file the first time a window opens.

/** A kautkata.com explanation of one check line (www/src/data/explain), in one language. */
export interface Help {
  name: string;
  what: string;
  why: string;
  fix: string[];
  shopify?: string;
}

const FILES = import.meta.glob<Record<string, Help>>("../data/help/*.json", { import: "default" });

/** item: "<section>/<item>". null when there is no explanation or it didn't load. */
export async function loadHelp(locale: string, item: string): Promise<Help | null> {
  for (const code of new Set([locale, "en"])) {
    const help = (await FILES[`../data/help/${code}.json`]?.().catch(() => null))?.[item];
    if (help) return help;
  }
  return null;
}
