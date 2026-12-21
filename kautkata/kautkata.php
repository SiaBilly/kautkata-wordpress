<?php
/**
 * Plugin Name:       Kautkata
 * Plugin URI:        https://kautkata.com/integrations
 * Description:       Kautkata in wp-admin: an independent technical inspection of your website from the outside (email delivery, domain, speed, accessibility, security, cookies, search and AI visibility). Reads only, changes nothing.
 * Version:           1.0.2
 * Requires at least: 6.7
 * Requires PHP:      7.4
 * Author:            SIA Billy
 * Author URI:        https://kautkata.com
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       kautkata
 * WC requires at least: 10.0
 * WC tested up to:   11.4
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

define( 'KAUTKATA_VERSION', '1.0.2' );
define( 'KAUTKATA_FILE', __FILE__ );
define( 'KAUTKATA_DIR', plugin_dir_path( __FILE__ ) );
define( 'KAUTKATA_URL', plugin_dir_url( __FILE__ ) );

require_once KAUTKATA_DIR . 'includes/class-kautkata-api.php';
require_once KAUTKATA_DIR . 'includes/class-kautkata-admin.php';
require_once KAUTKATA_DIR . 'includes/class-kautkata-catalog.php';
require_once KAUTKATA_DIR . 'includes/class-kautkata-dashboard.php';

// The plugin never reads or writes orders, so it works with WooCommerce's order tables (HPOS) and the block checkout.
add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', KAUTKATA_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', KAUTKATA_FILE, true );
		}
	}
);

Kautkata_Admin::init();
Kautkata_Catalog::init();
Kautkata_Dashboard::init();
