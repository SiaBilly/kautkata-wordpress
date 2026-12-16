=== Kautkata ===
Contributors: kautkata
Tags: woocommerce, seo, accessibility, email deliverability, site audit
Requires at least: 6.7
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

An independent technical inspection of your store, from the outside. Reads only, changes nothing.

== Description ==

Kautkata checks your store the way customers, search engines, mail servers and AI assistants see it, and tells you what to fix:

* **Email delivery**: SPF, DKIM and DMARC, so order emails don't land in spam.
* **Domain and DNS**: certificates, redirects, name servers.
* **Speed**: Lighthouse on phone and desktop.
* **Accessibility**: contrast, labels, alt text, keyboard use.
* **Security**: HTTPS and security headers.
* **Cookies and consent**: what loads before the visitor agrees.
* **Search, social and AI visibility**: titles, structured data, sitemaps, robots.txt, share cards, AI crawlers.

Connect your store once from **WooCommerce → Kautkata** (or **Tools → Kautkata** on a site without WooCommerce). The Kautkata dashboard then opens right there, the same one store owners use on other platforms:

* **Your product catalog**: products without pictures, pictures without alt text, thin descriptions, search titles and descriptions that are missing or too long, variants without a barcode (GTIN/EAN/UPC).
* **Every check in four groups**: does it reach people, can people use it, can people trust it, can people and machines find it.
* **Every finding explained**: what it is, why it matters and how to fix it.
* **Check only this**: re-run one section after a fix, free.
* **History and score**: every scan is kept, so you see what got better and what got worse.
* **Compare**: put your store next to a competitor's.
* **Pages to check**: add up to five pages of your own to every scan.
* **49 languages**: the dashboard speaks your wp-admin language.

Scans are free. The full report, if you want it, explains every finding with the exact values and files to change, in priority order, as a PDF you can hand to your developer. It costs €19, paid once on kautkata.com, and includes one free recheck within 30 days. There is no subscription and no account.

The plugin is read-only. It does not change your theme, products, orders or settings, and it adds nothing to your storefront.

See a real report: [kautkata.com/sample](https://kautkata.com/sample).

== External services ==

This plugin connects to Kautkata, the inspection service it is a front end for. Without it the plugin does nothing.

* **When:** only after an administrator or shop manager presses "Connect" on the plugin's page, having ticked the box that agrees to it. From then on, the plugin's page shows the Kautkata dashboard in a frame.
* **What is sent when connecting:** the site's address and its wp-admin address, the email address entered on the form, and a random site id and key the plugin makes for this connection. Kautkata then calls the site back once at `/?rest_route=/kautkata/v1/verify` to confirm the request came from the site itself.
* **What is sent when the page opens:** the site id, a signed token that expires after 12 hours, and your wp-admin language. Nothing about customers or orders is ever sent.
* **What Kautkata reads during a scan:** your published products, from `/?rest_route=/kautkata/v1/catalog`, which answers only requests signed with this site's key and valid for 15 minutes: for each product its name, slug, word count of the description, how many pictures it has and how many lack alt text, its variants and how many lack a barcode, and the search title and description set in Yoast SEO, Rank Math or SEOPress.
* **What Kautkata does with it:** scans the public website at that domain from the outside, like a visitor would, when you ask it to; keeps the results so the dashboard can show history; and mails links to full reports to that address.
* **Where:** `https://kautkata.com/api/wordpress/…` (connecting), `https://app.kautkata.com/wordpress` (the dashboard), and `https://kautkata.com/order/…` (full reports and their payment by Stripe).

The service is provided by SIA "Billy", Riga, Latvia. Terms of use: https://kautkata.com/terms. Privacy policy: https://kautkata.com/privacy.

== Installation ==

1. Install and activate the plugin.
2. Go to **WooCommerce → Kautkata** (or **Tools → Kautkata**).
3. Check the email address, tick the box and press **Connect**.
4. Press **Scan my store** in the dashboard.

The site must be reachable from the internet under a public domain name, and its REST API must answer, so Kautkata can confirm the connection. Sites on localhost or a bare IP address can't be connected.

== Frequently Asked Questions ==

= Does it change anything on my store? =

No. Kautkata only reads your public pages, like a visitor. The plugin stores its site id and key, and nothing else.

= Does it slow down my store? =

No. The plugin adds nothing to your storefront and only runs on its own admin page. The scan itself opens about forty pages of your store over a few minutes.

= Is it only for WooCommerce? =

It is made for WooCommerce stores, and works on any public WordPress site.

= Who is behind Kautkata? =

SIA "Billy" in Riga, Latvia, the same team that makes the Kautkata app for Shopify. Support: support@kautkata.com.

== Screenshots ==

1. Connect your store from the WooCommerce menu.

== Changelog ==

= 1.0.0 =
* First release: the Kautkata dashboard in wp-admin (18 checks, Check only this, history, score, compare), the full report on kautkata.com.
