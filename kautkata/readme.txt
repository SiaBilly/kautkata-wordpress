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

Start a free scan from **WooCommerce → Kautkata** (or **Tools → Kautkata** on a site without WooCommerce). A few minutes later the summary appears on the same page and its link arrives by email: how many problems there are, in which sections, and the most important ones.

The full report, if you want it, explains every finding with the exact values and files to change, in priority order, as a PDF you can hand to your developer. It costs €19, paid once on kautkata.com, and includes one free recheck within 30 days. There is no subscription and no account.

The plugin is read-only. It does not change your theme, products, orders or settings, and it adds nothing to your storefront.

See a real report: [kautkata.com/sample](https://kautkata.com/sample).

== External services ==

This plugin connects to Kautkata (kautkata.com), the inspection service it is a front end for. Without it the plugin does nothing.

* **When:** only when an administrator or shop manager presses "Start free scan" on the plugin's page, after ticking the box that agrees to send the data below; and, while that page is open, to show the status of the scans started there.
* **What is sent:** the site's domain name (from the WordPress address) and the email address entered on the form. To show a scan's status, the plugin sends that scan's id. Nothing about customers, orders or products is sent.
* **What Kautkata does with it:** scans the public website at that domain from the outside, like a visitor would, and emails the link to the summary to that address.
* **Where:** `https://kautkata.com/api/order` and `https://kautkata.com/api/order/<id>`. The summary and the optional full report open on `https://kautkata.com/order/<id>`.

The service is provided by SIA "Billy", Riga, Latvia. Terms of use: https://kautkata.com/terms. Privacy policy: https://kautkata.com/privacy.

== Installation ==

1. Install and activate the plugin.
2. Go to **WooCommerce → Kautkata** (or **Tools → Kautkata**).
3. Check the email address, tick the box and press **Start free scan**.

The site must be reachable from the internet under a public domain name. Scans of localhost or a bare IP address are refused.

== Frequently Asked Questions ==

= Does it change anything on my store? =

No. Kautkata only reads your public pages, like a visitor. The plugin stores the ids of your last ten scans and the email you used, and nothing else.

= Does it slow down my store? =

No. The plugin adds nothing to your storefront and only runs on its own admin page. The scan itself opens about forty pages of your store over a few minutes.

= Is it only for WooCommerce? =

It is made for WooCommerce stores, and works on any public WordPress site.

= Who is behind Kautkata? =

SIA "Billy" in Riga, Latvia, the same team that makes the Kautkata app for Shopify. Support: support@kautkata.com.

== Screenshots ==

1. Start a free scan from the WooCommerce menu.

== Changelog ==

= 1.0.0 =
* First release: free scans from wp-admin, the summary on the plugin's page, the full report on kautkata.com.
