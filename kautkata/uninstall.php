<?php
/**
 * Removes the plugin's options. Scans already made stay on Kautkata until they expire.
 *
 * @package Kautkata
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'kautkata_site' );
delete_option( 'kautkata_scans' );
delete_option( 'kautkata_email' );
delete_transient( 'kautkata_verify' );
