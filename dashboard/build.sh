#!/bin/sh
# Builds the dashboard into ../kautkata/assets/dashboard/.
# In xnf/kautkata.com it uses the Shopify app's components and node_modules (run `npm ci` in shopify/ first);
# in the public plugin repository, dashboard/app/ and this folder's own package.json (npm ci here).
set -e
cd "$(dirname "$0")"
if [ ! -e node_modules ]; then
  if [ -d ../../shopify/node_modules ]; then ln -s ../../shopify/node_modules node_modules; else npm ci; fi
fi
node_modules/.bin/vite build --config vite.config.ts
