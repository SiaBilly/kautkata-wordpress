<?php
/**
 * The link to Kautkata: registering the site with kautkata.com, and the app's API behind the dashboard.
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

/**
 * Nothing is sent to Kautkata until an administrator presses Connect.
 */
class Kautkata_API {

	const OPTION = 'kautkata_site';

	/** How long kautkata.com may call back to confirm a connect, in seconds. */
	const VERIFY_WINDOW = 300;

	/** How long a signed token is good for, in seconds. */
	const TOKEN_LIFE = 43200;

	/**
	 * Kautkata's website, where the site is registered and the full report is bought.
	 *
	 * @return string
	 */
	public static function site_url() {
		return defined( 'KAUTKATA_SITE_URL' ) ? untrailingslashit( KAUTKATA_SITE_URL ) : 'https://kautkata.com';
	}

	/**
	 * The Kautkata app, whose API the dashboard on the plugin's page reads.
	 *
	 * @return string
	 */
	public static function app_url() {
		return defined( 'KAUTKATA_APP_URL' ) ? untrailingslashit( KAUTKATA_APP_URL ) : 'https://app.kautkata.com';
	}

	/**
	 * This site's id and secret, once connected.
	 *
	 * @return array|null With id, secret, domain.
	 */
	public static function site() {
		$site = get_option( self::OPTION );
		return is_array( $site ) && isset( $site['id'], $site['secret'] ) && ! empty( $site['connected'] ) ? $site : null;
	}

	/**
	 * Registers this site with kautkata.com. kautkata.com calls the site back (rest_verify) to make sure the request
	 * came from the site itself, so nobody can attach someone else's domain.
	 *
	 * @param string $email Where Kautkata mails the links to reports.
	 * @return true|WP_Error
	 */
	public static function connect( $email ) {
		$site = array(
			'id'        => bin2hex( random_bytes( 16 ) ),
			'secret'    => bin2hex( random_bytes( 32 ) ),
			'connected' => false,
		);
		update_option( self::OPTION, $site, false );
		set_transient( 'kautkata_verify', $site['id'], self::VERIFY_WINDOW );

		$response = wp_remote_post(
			self::site_url() . '/api/wordpress/connect',
			array(
				'timeout' => 30,
				'headers' => array( 'Content-Type' => 'application/json' ),
				'body'    => wp_json_encode(
					array(
						'site'   => $site['id'],
						'secret' => $site['secret'],
						'home'   => home_url( '/' ),
						'admin'  => admin_url(),
						'email'  => $email,
						'agree'  => true,
					)
				),
			)
		);
		delete_transient( 'kautkata_verify' );

		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'kautkata_network', $response->get_error_message() );
		}
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( ! is_array( $data ) ) {
			return new WP_Error( 'kautkata_server', '' );
		}
		if ( empty( $data['ok'] ) ) {
			return new WP_Error( 'kautkata_' . sanitize_key( isset( $data['error'] ) ? $data['error'] : 'server' ), '' );
		}
		$site['connected'] = true;
		$site['domain']    = isset( $data['domain'] ) ? sanitize_text_field( $data['domain'] ) : '';
		update_option( self::OPTION, $site, false );
		return true;
	}

	/**
	 * Forgets the connection here. Scans already made stay on Kautkata, under the old site id.
	 */
	public static function disconnect() {
		delete_option( self::OPTION );
	}

	/**
	 * The REST route kautkata.com calls back while a connect is under way.
	 */
	public static function register_routes() {
		register_rest_route(
			'kautkata/v1',
			'/verify',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'rest_verify' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'nonce' => array(
						'type'              => 'string',
						'required'          => true,
						'sanitize_callback' => 'sanitize_text_field',
					),
				),
			)
		);
	}

	/**
	 * Proves to kautkata.com that this site holds the secret it was sent: answers only during a connect, and signs a
	 * message that can never be mistaken for a dashboard token.
	 *
	 * @param WP_REST_Request $request The callback.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function rest_verify( $request ) {
		$pending = get_transient( 'kautkata_verify' );
		$site    = get_option( self::OPTION );
		$nonce   = (string) $request->get_param( 'nonce' );
		if ( ! $pending || ! is_array( $site ) || ! isset( $site['id'], $site['secret'] ) || $pending !== $site['id'] || ! preg_match( '/^[A-Za-z0-9_-]{20,40}$/', $nonce ) ) {
			return new WP_Error( 'kautkata_not_connecting', 'Not connecting.', array( 'status' => 404 ) );
		}
		return rest_ensure_response(
			array(
				'site' => $site['id'],
				'sig'  => hash_hmac( 'sha256', 'verify:' . $nonce, $site['secret'] ),
			)
		);
	}

	/**
	 * A token kautkata.com checks: this site's id, an expiry TOKEN_LIFE seconds ahead, and their signature.
	 *
	 * @param array $site From site().
	 * @return string
	 */
	public static function token( $site ) {
		$exp = time() + self::TOKEN_LIFE;
		return $site['id'] . '.' . $exp . '.' . hash_hmac( 'sha256', 'open:' . $site['id'] . '.' . $exp, $site['secret'] );
	}

	/**
	 * Calls the app's API for this site (app.kautkata.com/api/wordpress), from this server.
	 *
	 * @param array      $site   From site().
	 * @param string     $method GET or POST.
	 * @param array|null $fields Form fields to post.
	 * @return array|WP_Error The answer: status and decoded body.
	 */
	public static function app( $site, $method, $fields = null ) {
		$args = array(
			'method'  => $method,
			'timeout' => 20,
			'headers' => array( 'X-Kautkata-Token' => self::token( $site ) ),
		);
		if ( null !== $fields ) {
			$args['body'] = $fields;
		}
		$response = wp_remote_request( add_query_arg( 'locale', get_user_locale(), self::app_url() . '/api/wordpress' ), $args );
		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'kautkata_network', $response->get_error_message() );
		}
		$code = (int) wp_remote_retrieve_response_code( $response );
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( 401 === $code ) {
			return new WP_Error( 'kautkata_token', '' );
		}
		if ( ! is_array( $data ) || $code >= 400 ) {
			return new WP_Error( 'kautkata_server', '' );
		}
		return $data;
	}
}
