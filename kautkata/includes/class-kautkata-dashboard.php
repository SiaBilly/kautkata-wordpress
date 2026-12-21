<?php
/**
 * The dashboard's data and buttons, for the dashboard script on the plugin's page: a REST route on this site that only
 * its administrators may call, which asks Kautkata from this server. The browser never talks to Kautkata itself.
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

/**
 * GET and POST /wp-json/kautkata/v1/app
 */
class Kautkata_Dashboard {

	/**
	 * The form fields the dashboard's buttons send, and how each is cleaned. Nothing else is passed on.
	 */
	const FIELDS = array(
		'intent'       => 'key',
		'only'         => 'key',
		'compare'      => 'key',
		'domain'       => 'text',
		'competitor'   => 'text',
		'reportLocale' => 'text',
		'pages'        => 'textarea',
		'password'     => 'raw',
	);

	/**
	 * Hooks.
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_routes' ) );
	}

	/**
	 * The route.
	 */
	public static function register_routes() {
		register_rest_route(
			'kautkata/v1',
			'/app',
			array(
				array(
					'methods'             => 'GET',
					'callback'            => array( __CLASS__, 'load' ),
					'permission_callback' => array( __CLASS__, 'allowed' ),
				),
				array(
					'methods'             => 'POST',
					'callback'            => array( __CLASS__, 'act' ),
					'permission_callback' => array( __CLASS__, 'allowed' ),
				),
			)
		);
	}

	/**
	 * Administrators only (the REST nonce proves the request comes from their wp-admin).
	 *
	 * @return bool
	 */
	public static function allowed() {
		return current_user_can( 'manage_options' );
	}

	/**
	 * What the dashboard shows.
	 *
	 * @return WP_REST_Response|WP_Error
	 */
	public static function load() {
		$site = Kautkata_API::site();
		if ( ! $site ) {
			return self::error( new WP_Error( 'kautkata_token', '' ) );
		}
		$data = Kautkata_API::app( $site, 'GET' );
		return is_wp_error( $data ) ? self::error( $data ) : rest_ensure_response( $data );
	}

	/**
	 * A button: scan, Check only this, compare, the report language and pages to check, or a checkout on kautkata.com.
	 *
	 * @param WP_REST_Request $request The request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function act( $request ) {
		$site = Kautkata_API::site();
		if ( ! $site ) {
			return self::error( new WP_Error( 'kautkata_token', '' ) );
		}
		$data = Kautkata_API::app( $site, 'POST', self::fields( $request ) );
		return is_wp_error( $data ) ? self::error( $data ) : rest_ensure_response( $data );
	}

	/**
	 * The known fields of the request, cleaned.
	 *
	 * @param WP_REST_Request $request The request.
	 * @return array
	 */
	public static function fields( $request ) {
		$fields = array();
		foreach ( self::FIELDS as $name => $kind ) {
			$value = $request->get_param( $name );
			if ( null === $value || is_array( $value ) ) {
				continue;
			}
			$value = (string) $value;
			switch ( $kind ) {
				case 'key':
					$fields[ $name ] = sanitize_key( $value );
					break;
				case 'textarea':
					$fields[ $name ] = sanitize_textarea_field( $value );
					break;
				case 'raw':
					// The storefront password of a password-protected site, used once for a scan: kept exactly as typed.
					$fields[ $name ] = $value;
					break;
				default:
					$fields[ $name ] = sanitize_text_field( $value );
			}
		}
		return $fields;
	}

	/**
	 * An error the dashboard shows as it is, in the admin's language.
	 *
	 * @param WP_Error $error From Kautkata_API.
	 * @return WP_Error
	 */
	private static function error( $error ) {
		$code = substr( $error->get_error_code(), strlen( 'kautkata_' ) );
		return new WP_Error( $error->get_error_code(), Kautkata_Admin::error_text( $code ), array( 'status' => 'token' === $code ? 401 : 502 ) );
	}
}
