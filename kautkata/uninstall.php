<?php
/**
 * Removes the plugin's options. Scans already made stay on kautkata.com until they expire.
 *
 * @package Kautkata
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'kautkata_scans' );
delete_option( 'kautkata_email' );
