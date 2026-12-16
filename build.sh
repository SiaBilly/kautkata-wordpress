#!/bin/sh
# Zips the plugin for upload to wordpress.org/plugins/developers/add: dist/kautkata-<version>.zip
set -e
cd "$(dirname "$0")"
v=$(sed -n 's/^ \* Version: *//p' kautkata/kautkata.php)
mkdir -p dist && rm -f "dist/kautkata-$v.zip"
zip -qr "dist/kautkata-$v.zip" kautkata -x '*.DS_Store'
echo "dist/kautkata-$v.zip"
