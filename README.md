# Kautkata for WordPress / WooCommerce

The plugin `kautkata` for the WordPress.org plugin directory. It starts a free scan of the store from wp-admin
(**WooCommerce → Kautkata**, or **Tools → Kautkata** without WooCommerce) and shows the summary there. It is a thin front
end for kautkata.com's public order API (`www/worker/orders.ts`): `POST /api/order` with `src: 'wordpress'` (stored as
`orders.source = 'wordpress'`, so plugin users can be counted), then `GET /api/order/<id>` for the status. The full
report is bought on kautkata.com's order page, as from the website. Nothing in the plugin reads orders or customers.

Why it exists (2026-12-16): the WooCommerce Marketplace application refuses products "in development"; a live plugin
on WordPress.org with users is the way in. Woo Marketplace rules it already meets: PHP 7.4+, HPOS and block checkout
compatibility declared (`kautkata.php`), works with the latest two WordPress and WooCommerce majors.

## Layout

- `kautkata/`: the plugin exactly as it ships (zip this folder, or commit it to SVN `trunk/`).
- `kautkata/readme.txt`: the directory page. Keep `Stable tag` equal to `Version` in `kautkata.php`.
- `.wordpress-org/`: icon, screenshots (and later the banner) for SVN `assets/`, not in the zip.
- `kautkata/languages/kautkata.pot`: strings for translate.wordpress.org.

## Checks

```bash
# WordPress coding standards + PHP 7.4 compatibility (composer: wp-coding-standards/wpcs, phpcompatibility/phpcompatibility-wp)
phpcs --standard=WordPress,PHPCompatibilityWP --runtime-set testVersion 7.4- --runtime-set text_domain kautkata --extensions=php kautkata
wp i18n make-pot kautkata kautkata/languages/kautkata.pot --slug=kautkata --exclude=languages
./build.sh   # dist/kautkata-<version>.zip
```

Texts that repeat kautkata.com's offer (€19, 7 days, 30 days) are written in the plugin; change them with
`www/src/data/offer.ts`.

## Languages

English in the plugin. Translations come from translate.wordpress.org once the plugin is live (language packs);
bundling our own 48 languages here is a later step.
