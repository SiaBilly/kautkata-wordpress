// A finding in a merchant's words, and where in the Shopify admin its line is fixed.
import { firstSentence } from "../components/HelpText";
import { tipKey } from "../i18n/source";
import type { I18n } from "../i18n/t";
import type { Finding } from "./summary";

/** Check lines many different findings point to: the line's own "why" would be about something else. */
const MIXED = new Set(["speed/failed-audits", "best-practices/best-practices-score", "standard-files/per-file-advice", "search-engines/title-description", "search-engines/lighthouse-seo", "accessibility/lighthouse-audits"]);
const FITS = new Set(["lighthouse.color-contrast", "search-engines.no-title"]);

/** t() gives the key back when there is no such text. */
const own = (key: string, t: I18n["t"]) => (t(key) === key ? null : t(key));

/** Plain words where the app has them for this finding, else the engine's title (in the report language). */
export const nameOf = (f: Finding, t: I18n["t"]) => own(`plain.${f.id}`, t) ?? f.title;

/** One sentence on why it matters, or null when nothing fitting is written. */
export function whyOf(f: Finding, t: I18n["t"]): string | null {
  const written = own(`why.${f.id}`, t);
  if (written || !f.item || (MIXED.has(f.item) && !FITS.has(f.id))) return written;
  const [section, item] = f.item.split("/");
  const key = tipKey(section!, item!, "text");
  const tip = t(key);
  return tip === key ? null : firstSentence(tip);
}

const POLICIES = "settings/legal", PRIVACY = "settings/customer-privacy", PREFERENCES = "online_store/preferences", DOMAINS = "settings/domains", APPS = "settings/apps", THEMES = "themes";
/** Check line → the admin page where a merchant changes it. Only lines the admin has a place for. */
export const ADMIN: Record<string, string> = {
  "https/trusted-certificate": DOMAINS, "https/days-left": DOMAINS, "https/every-address": DOMAINS,
  "speed/tbt": APPS, "speed/requests-by-type": APPS, "privacy/third-party-servers": APPS, "privacy/tracking-tools": APPS,
  "accessibility/image-alt": "products",
  "best-practices/favicon": THEMES, "social-sharing/social-profiles": THEMES,
  "privacy/cookies-zero-clicks": PRIVACY, "privacy/consent-tool": PRIVACY,
  "privacy/policy-links": POLICIES, "privacy/privacy-policy-content": POLICIES, "privacy/template-placeholders": POLICIES,
  "business-details/email-address": POLICIES, "business-details/postal-address": POLICIES,
  "selling-online/delivery-payment-page": POLICIES, "selling-online/purchase-terms": POLICIES, "selling-online/withdrawal-period": POLICIES,
  "search-engines/title-description": PREFERENCES, "social-sharing/share-image": PREFERENCES,
};

/** A Shopify shop, not a site of another platform (wix:<instance>, wp:<site>), which have no Shopify admin or Shopify fix notes. */
export const isShopify = (shop: string) => shop.endsWith(".myshopify.com");

/** shop: x.myshopify.com. Opens in a new tab, so it works in the admin and in /preview. */
export const adminUrl = (shop: string, item: string) => (ADMIN[item] && isShopify(shop) ? `https://admin.shopify.com/store/${shop.replace(/\.myshopify\.com$/, "")}/${ADMIN[item]}` : null);
