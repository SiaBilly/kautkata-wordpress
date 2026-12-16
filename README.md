# Kautkata for WordPress / WooCommerce

The plugin `kautkata` for the WordPress.org plugin directory (submitted 2026-12-16, account `kautkata`). Its wp-admin page
(its own top-level **Kautkata** menu; a plain WordPress plugin, WooCommerce optional) shows the Kautkata app's own dashboard in an
iframe, as the Wix app does: all 19 sections including the product catalog, "Check only this", history, score, compare, 49 languages. The plugin is only the
connection; it has no UI of its own beyond the connect form.

## How it fits together

| Part | Where |
|---|---|
| Plugin: connect form, iframe, verify callback | `kautkata/includes/` |
| Site registry, token check, full-report checkout | kautkata.com Worker, `www/worker/wordpress.ts` (`/api/wordpress/{connect,state,buy}`), KV `wp:site:<id>` |
| Dashboard | the Shopify app's dashboard at `https://app.kautkata.com/wordpress` (`shopify/app/routes/wordpress.tsx`, `lib/wordpress.server.ts`), scans keyed `wp:<site>`, wp-admin look `.kk-wp` in `app/styles/scan.css` |
| Full reports | ordinary kautkata.com orders, `source = 'wordpress'`, `ref = 'wp:<site>:<order id>'`, paid by Stripe in a new tab |

1. **Connect** (once): the plugin makes a random site id (32 hex) and secret (64 hex), and posts them with the home URL,
   the admin URL and the email to `/api/wordpress/connect`. The Worker calls the site back at
   `<home>/?rest_route=/kautkata/v1/verify&nonce=…`; the plugin answers only during the 5 minutes after Connect, with
   `HMAC(secret, "verify:<nonce>")`. Only then is the site kept, so nobody can attach someone else's domain.
2. **Open**: on every page load the plugin signs `token = <site>.<exp>.HMAC(secret, "open:<site>.<exp>")` (12 hours) and
   frames `app.kautkata.com/wordpress?wp=<token>&locale=<user locale>`. The app asks the Worker for the site behind the
   token and sends `frame-ancestors` for that site's own origins only.
3. **Catalog** (the 19th section): while a scan waits in the queue, the app asks the Worker for a signed address
   (`/api/wordpress/catalog`, app token only; `HMAC(secret, "catalog:<site>.<exp>")`, 15 minutes) and pages through the
   plugin's `/kautkata/v1/catalog` (`includes/class-kautkata-catalog.php`, 100 published products a page, up to 10,000),
   which returns the engine's rows directly (`shopify/app/lib/wordpress-catalog.server.ts`). Search title/description
   come from Yoast SEO, Rank Math or SEOPress meta; barcodes from WooCommerce's GTIN field (9.2+) or common feed-plugin meta.
4. **Buy**: the dashboard's full-report button asks `/api/wordpress/buy`, which opens Stripe Checkout (€19, the free
   recheck as on the website).

Local test (2026-12-16): WordPress 7.2 + WooCommerce 11.3 on `php -S` (needs `PHP_CLI_SERVER_WORKERS>1`, since the
connect callback comes back while the plugin waits), `wrangler dev` for the Worker, `npm run start` for the app, with
`KAUTKATA_SITE_URL` / `KAUTKATA_APP_URL` set in wp-config.php and `KAUTKATA_SITE` for the app.

## Layout

- `kautkata/`: the plugin exactly as it ships (zip this folder, or commit it to SVN `trunk/`).
- `kautkata/readme.txt`: the directory page. Keep `Stable tag` equal to `Version` in `kautkata.php`.
- `.wordpress-org/`: icon and screenshots for SVN `assets/`, not in the zip.
- `kautkata/languages/kautkata.pot`: the connect page's strings for translate.wordpress.org. The dashboard itself is
  translated with the app (`shopify/app/i18n/`).

## Checks

```bash
# WordPress coding standards + PHP 7.4 compatibility (composer: wp-coding-standards/wpcs, phpcompatibility/phpcompatibility-wp)
phpcs --standard=WordPress,PHPCompatibilityWP --runtime-set testVersion 7.4- --runtime-set text_domain kautkata --extensions=php kautkata
wp i18n make-pot kautkata kautkata/languages/kautkata.pot --slug=kautkata --exclude=languages
./build.sh   # dist/kautkata-<version>.zip
```
