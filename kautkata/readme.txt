=== Kautkata ===
Contributors: kautkata
Tags: site audit, seo, accessibility, email deliverability, security
Requires at least: 6.7
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.2
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

An independent technical inspection of your website, from the outside. Reads only, changes nothing.

== Description ==

Kautkata checks your website the way visitors, search engines, mail servers and AI assistants see it, and tells you what to fix:

* **Email delivery**: SPF, DKIM and DMARC, so your site's emails don't land in spam.
* **Domain and DNS**: certificates, redirects, name servers.
* **Speed**: Lighthouse on phone and desktop.
* **Accessibility**: contrast, labels, alt text, keyboard use.
* **Security**: HTTPS and security headers.
* **Cookies and consent**: what loads before the visitor agrees.
* **Search, social and AI visibility**: titles, structured data, sitemaps, robots.txt, share cards, AI crawlers.

Connect your site once from the **Kautkata** menu in wp-admin. That page is then the full Kautkata dashboard, drawn in wp-admin, the same one site owners use on other platforms:

* **Your products, on WooCommerce sites**: products without pictures, pictures without alt text, thin descriptions, search titles and descriptions that are missing or too long, variants without a barcode (GTIN/EAN/UPC).
* **Every check in four groups**: does it reach people, can people use it, can people trust it, can people and machines find it.
* **Every finding explained**: what it is, why it matters and how to fix it.
* **Check only this**: re-run one section after a fix, free.
* **History and score**: every scan is kept, so you see what got better and what got worse.
* **Compare**: put your site next to a competitor's.
* **Pages to check**: add up to five pages of your own to every scan.
* **49 languages**: Kautkata speaks your wp-admin language.

Scans are free. The full report, if you want it, explains every finding with the exact values and files to change, in priority order, as a PDF you can hand to your developer. It costs €19, paid once on kautkata.com, and includes one free recheck within 30 days. There is no subscription and no account.

The plugin is read-only. It does not change your theme, posts, pages or settings, and it adds nothing to your public site.

See a real report: [kautkata.com/sample](https://kautkata.com/sample).

== External services ==

This plugin connects to Kautkata, the inspection service it is a front end for. Without it the plugin does nothing.

* **When:** only after an administrator presses "Connect" on the plugin's page, having ticked the box that agrees to it. From then on, the plugin's page asks your own site (its REST API, `kautkata/v1/app`, administrators only) for the dashboard, and your site's server asks Kautkata. The browser never talks to Kautkata itself.
* **What is sent when connecting:** the site's address and its wp-admin address, the email address entered on the form, and a random site id and key the plugin makes for this connection. Kautkata then calls the site back once at `/?rest_route=/kautkata/v1/verify` to confirm the request came from the site itself.
* **What is sent while you use the page:** the site id, a signed token that expires after 12 hours and your wp-admin language, from your server to `https://app.kautkata.com/api/wordpress`; when you press a button, also what that button needs: the section to check, the pages you listed under "Pages to check", the report language, a competitor's address to compare, or your site's storefront password if you typed one (used once for that scan, never stored). Nothing about your visitors, users, customers or orders is ever sent.
* **What Kautkata reads during a scan, on sites with WooCommerce:** your published products, from `/?rest_route=/kautkata/v1/catalog`, which answers only requests signed with this site's key and valid for 15 minutes: for each product its name, slug, word count of the description, how many pictures it has and how many lack alt text, its variants and how many lack a barcode, and the search title and description set in Yoast SEO, Rank Math or SEOPress.
* **What Kautkata does with it:** scans the public website at that domain from the outside, like a visitor would, when you ask it to; keeps the results so the dashboard can show history; and mails links to full reports to that address.
* **Where:** `https://kautkata.com/api/wordpress/…` (connecting), `https://app.kautkata.com/api/wordpress` (the dashboard, scans and comparisons), Stripe Checkout (`https://checkout.stripe.com`, opened in a new tab only when you choose to buy the full report or monthly monitoring), and `https://kautkata.com/order/…` and `https://kautkata.com/monitor/…` (your report and your monitoring afterwards). Stripe's terms: https://stripe.com/legal, privacy: https://stripe.com/privacy.

The service is provided by SIA "Billy", Riga, Latvia. Terms of use: https://kautkata.com/terms. Privacy policy: https://kautkata.com/privacy.

== Source code ==

The dashboard script in `assets/dashboard/` is built, unminified, from the source in the plugin's public repository: https://github.com/SiaBilly/kautkata-wordpress (folder `dashboard/`, built with `dashboard/build.sh`).

== Installation ==

1. Install and activate the plugin.
2. Open **Kautkata** in the wp-admin menu.
3. Check the email address, tick the box and press **Connect**.
4. Press **Scan my site**.

The site must be reachable from the internet under a public domain name, and its REST API must answer, so Kautkata can confirm the connection. Sites on localhost or a bare IP address can't be connected.

== Frequently Asked Questions ==

= Does it change anything on my site? =

No. Kautkata only reads your public pages, like a visitor. The plugin stores its site id and key, and nothing else.

= Does it slow down my site? =

No. The plugin adds nothing to your public site and only runs on its own admin page. The scan itself opens about forty pages of your site over a few minutes.

= Do I need WooCommerce? =

No. It works on any public WordPress site. With WooCommerce, the scan also checks your products.

= Who is behind Kautkata? =

SIA "Billy" in Riga, Latvia, the same team that makes the Kautkata app for Shopify. Support: support@kautkata.com.

== Screenshots ==

1. Connect your site from the Kautkata menu.

== Changelog ==

= 1.0.2 =
* The full dashboard is now drawn in wp-admin itself, with WordPress's own look: the score, the four groups, every finding with how to fix it, Check only this, history, compare and Pages to check. No more embedded frame.
* Your browser talks only to your own site; your site's server talks to Kautkata.

= 1.0.1 =
* A plain WordPress plugin: its own Kautkata menu in wp-admin, for administrators, on any WordPress site.
* WooCommerce is optional: when it is active, the scan also checks your products (pictures, alt text, descriptions, search titles, barcodes).
* The dashboard speaks of your site, not your store, and the full report is paid on kautkata.com.

= 1.0.0 =
* First release: the Kautkata dashboard in wp-admin (18 checks, Check only this, history, score, compare), the full report on kautkata.com.
