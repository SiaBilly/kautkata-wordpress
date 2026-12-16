<?php
/**
 * The kautkata.com order API: the same endpoints the order form on kautkata.com uses.
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

/**
 * Talks to https://kautkata.com/api/order. Nothing is sent until the admin starts a scan.
 */
class Kautkata_API {

	const BASE = 'https://kautkata.com';

	/**
	 * Orders a free summary of the store.
	 *
	 * @param string $domain The store's host name.
	 * @param string $email  Where the summary's link is mailed.
	 * @return string|WP_Error The order id.
	 */
	public static function order_summary( $domain, $email ) {
		$response = wp_remote_post(
			self::BASE . '/api/order',
			array(
				'timeout' => 20,
				'headers' => array( 'Content-Type' => 'application/json' ),
				'body'    => wp_json_encode(
					array(
						'd'     => $domain,
						'email' => $email,
						'kind'  => 'summary',
						'agree' => true,
						'src'   => 'wordpress',
					)
				),
			)
		);
		$data     = self::decode( $response );
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		if ( empty( $data['id'] ) || ! self::is_id( $data['id'] ) ) {
			return new WP_Error( 'kautkata_server', '' );
		}
		return $data['id'];
	}

	/**
	 * The status of an order: queued, running, ready, expired or failed, with its counts and top findings when ready.
	 *
	 * @param string $id Order id.
	 * @return array|WP_Error
	 */
	public static function status( $id ) {
		if ( ! self::is_id( $id ) ) {
			return new WP_Error( 'kautkata_none', '' );
		}
		return self::decode( wp_remote_get( self::BASE . '/api/order/' . rawurlencode( $id ), array( 'timeout' => 15 ) ) );
	}

	/**
	 * The order's page on kautkata.com: the summary, its PDF, and the full report.
	 *
	 * @param string $id Order id.
	 * @return string
	 */
	public static function page_url( $id ) {
		return self::BASE . '/order/' . rawurlencode( $id );
	}

	/**
	 * The summary's PDF.
	 *
	 * @param string $id Order id.
	 * @return string
	 */
	public static function pdf_url( $id ) {
		return self::BASE . '/api/order/' . rawurlencode( $id ) . '.pdf';
	}

	/**
	 * Order ids are 20 to 40 letters, digits, - and _.
	 *
	 * @param mixed $id Value to test.
	 * @return bool
	 */
	public static function is_id( $id ) {
		return is_string( $id ) && 1 === preg_match( '/^[A-Za-z0-9_-]{20,40}$/', $id );
	}

	/**
	 * A JSON answer as an array; the API's own error code (address, email, too_many, too_many_store, none) as a WP_Error.
	 *
	 * @param array|WP_Error $response From wp_remote_*.
	 * @return array|WP_Error
	 */
	private static function decode( $response ) {
		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'kautkata_network', $response->get_error_message() );
		}
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( ! is_array( $data ) ) {
			return new WP_Error( 'kautkata_server', '' );
		}
		if ( isset( $data['error'] ) ) {
			return new WP_Error( 'kautkata_' . sanitize_key( $data['error'] ), '' );
		}
		return $data;
	}
}
