<?php
/**
 * Loads WordPress' own test suite (wp-phpunit) with the plugin active.
 *
 * @package Kautkata
 */

require_once dirname( __DIR__ ) . '/vendor/yoast/phpunit-polyfills/phpunitpolyfills-autoload.php';

putenv( 'WP_PHPUNIT__TESTS_CONFIG=' . __DIR__ . '/wp-tests-config.php' );
$kautkata_tests = getenv( 'WP_PHPUNIT__DIR' ) ?: dirname( __DIR__ ) . '/vendor/wp-phpunit/wp-phpunit';

require_once $kautkata_tests . '/includes/functions.php';

tests_add_filter(
	'muplugins_loaded',
	static function () {
		require dirname( __DIR__ ) . '/kautkata/kautkata.php';
	}
);

require $kautkata_tests . '/includes/bootstrap.php';
