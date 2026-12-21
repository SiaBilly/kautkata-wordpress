// What of a scan's result concerns the merchant: the engine reports what it measured on an address, also where the
// address is Shopify's own (x.myshopify.com), and sometimes the same fault twice (its own check and Lighthouse's).
// Applied when results are read (lib/scans.server.ts), so old scans get it too.
import type { Finding, SectionResult } from "./summary";

/** The store has no domain of its own yet: the platform looks after the domain's DNS and mail (x.myshopify.com, or a free
 *  Wix site at user.wixsite.com/site). */
export const isPlatformHost = (host: string) => /\.(myshopify\.com|wixsite\.com)(\/|$)/.test(host);

/** Sections about the domain itself; they say nothing about a store on Shopify's address. */
export const DOMAIN_SECTIONS = new Set(["dns", "email"]);

/** Email measured on the shop's sender domain (the engine's email/sender line): it applies on Shopify's address too. */
const onSender = (r: SectionResult) => r.slug === "email" && (!!r.passed?.includes("email/sender") || r.findings?.some((f) => f.item === "email/sender"));

/** Whether a section is about this store before any result says so: Email is, when the sender address is a domain of its own. */
export const appliesTo = (slug: string, host: string, mailDomain: string | null) =>
  !isPlatformHost(host) || !DOMAIN_SECTIONS.has(slug) || (slug === "email" && !!mailDomain && !isPlatformHost(mailDomain));

/** Lighthouse's finding → the engine's own one about the same fault. The first of the two goes when both are there. */
const TWICE: [drop: string, keep: string][] = [
  ["lighthouse.meta-description", "search-engines.no-description"],
  ["best-practices.console-errors", "lighthouse.errors-in-console"],
];

/** null: the section does not apply to this store. */
export function relevant(r: SectionResult, host: string): SectionResult | null {
  const platform = isPlatformHost(host);
  if (platform && DOMAIN_SECTIONS.has(r.slug) && !onSender(r)) return null;
  const all = r.findings;
  if (!all) return r;
  const has = (id: string) => all.some((f) => f.id === id);
  const drop = (f: Finding) => (platform && f.item === "https/every-address") || TWICE.some(([a, b]) => f.id === a && has(b));
  const findings = all.filter((f) => !drop(f));
  if (findings.length === all.length) return r;
  const gone = (status: Finding["status"]) => all.filter((f) => f.status === status && drop(f)).length;
  const problems = Math.max(0, r.problems - gone("problem")), warnings = Math.max(0, r.warnings - gone("warn"));
  return { ...r, findings, problems, warnings, status: problems ? "problem" : warnings ? "warn" : "pass" };
}

/** Check lines that say nothing while something else is missing: no SPF record, so no lookups to count. */
const NEEDS: Record<string, string> = { "email/spf-lookups": "email.no-spf", "email/dmarc-rua": "email.no-dmarc" };
export const doesNotApply = (item: string, listed: Finding[]) => listed.some((f) => f.id === NEEDS[item]);

/**
 * What to look at first among equally serious findings: what stops a sale or breaks the law, then mail and dead links,
 * then speed and access, then how the store is found. Check lines not listed come last, in the report's order.
 */
const FIRST = [
  "https/trusted-certificate", "https/days-left", "search-engines/noindex",
  "selling-online/purchase-terms", "selling-online/withdrawal-period", "selling-online/delivery-payment-page",
  "privacy/policy-links", "privacy/template-placeholders", "privacy/consent-tool", "privacy/after-reject", "privacy/cookies-zero-clicks",
  "business-details/email-address", "business-details/postal-address", "business-details/registration-number",
  "broken-links/internal-links", "email/spf", "email/dmarc", "email/dkim", "email/mx",
  "speed/performance-score", "speed/lcp", "speed/tbt", "speed/cls", "speed/page-weight", "speed/app-weight",
  "accessibility/accessibility-score", "accessibility/lighthouse-audits", "accessibility/image-alt", "accessibility/form-labels", "accessibility/link-text",
  "search-engines/product-data", "search-engines/title-description", "best-practices/favicon", "social-sharing/share-image", "social-sharing/open-graph", "best-practices/console-errors",
];
/** The first lines of FIRST, up to the mail ones: what stops a sale, breaks a law or loses mail (the score weighs them 3). */
export const HEAVY = FIRST.indexOf("email/mx") + 1;
export const urgency = (item: string | null) => {
  const i = item ? FIRST.indexOf(item) : -1;
  return i < 0 ? FIRST.length : i;
};
