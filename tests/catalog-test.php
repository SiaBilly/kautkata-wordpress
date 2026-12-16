<?php
/**
 * The catalog route: only kautkata.com, with a fresh signature made from the site's secret, may read it.
 *
 * @package Kautkata
 */

/**
 * Kautkata_Catalog.
 */
class Kautkata_Catalog_Test extends WP_UnitTestCase {

	const ID     = 'c0ffee00c0ffee00c0ffee00c0ffee00';
	const SECRET = '5ec2e75ec2e75ec2e75ec2e75ec2e75ec2e75ec2e75ec2e75ec2e75ec2e75ec2';

	/**
	 * A connected site.
	 */
	public function set_up() {
		parent::set_up();
		update_option(
			Kautkata_API::OPTION,
			array(
				'id'        => self::ID,
				'secret'    => self::SECRET,
				'connected' => true,
				'domain'    => 'example.org',
			)
		);
		do_action( 'rest_api_init' );
	}

	/**
	 * Reads the catalog.
	 *
	 * @param int    $exp     Expiry.
	 * @param string $sig     Signature.
	 * @return WP_REST_Response
	 */
	private static function read( $exp, $sig ) {
		$request = new WP_REST_Request( 'GET', '/kautkata/v1/catalog' );
		$request->set_param( 'exp', $exp );
		$request->set_param( 'sig', $sig );
		return rest_do_request( $request );
	}

	/**
	 * Signs like kautkata.com.
	 *
	 * @param int    $exp     Expiry.
	 * @param string $purpose The signed message's prefix.
	 * @return string
	 */
	private static function sign( $exp, $purpose = 'catalog' ) {
		return hash_hmac( 'sha256', $purpose . ':' . self::ID . '.' . $exp, self::SECRET );
	}

	public function test_signed_request_reads_the_catalog() {
		$exp      = time() + 900;
		$response = self::read( $exp, self::sign( $exp ) );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame(
			array(
				'products' => array(),
				'total'    => 0,
				'next'     => null,
			),
			$response->get_data(),
			'a site without WooCommerce has no products'
		);
	}

	public function test_signature_in_capitals_is_accepted() {
		$exp = time() + 900;
		$this->assertSame( 200, self::read( $exp, strtoupper( self::sign( $exp ) ) )->get_status() );
	}

	public function test_wrong_signature_is_refused() {
		$exp = time() + 900;
		$this->assertSame( 401, self::read( $exp, str_repeat( '0', 64 ) )->get_status() );
	}

	public function test_signature_for_another_purpose_is_refused() {
		$exp = time() + 900;
		$this->assertSame( 401, self::read( $exp, self::sign( $exp, 'open' ) )->get_status() );
		$this->assertSame( 401, self::read( $exp, self::sign( $exp, 'verify' ) )->get_status() );
	}

	public function test_expired_signature_is_refused() {
		$exp = time() - 1;
		$this->assertSame( 401, self::read( $exp, self::sign( $exp ) )->get_status() );
	}

	public function test_signature_for_more_than_an_hour_is_refused() {
		$exp = time() + 3700;
		$this->assertSame( 401, self::read( $exp, self::sign( $exp ) )->get_status() );
	}

	public function test_changed_expiry_breaks_the_signature() {
		$exp = time() + 900;
		$this->assertSame( 401, self::read( $exp + 60, self::sign( $exp ) )->get_status() );
	}

	public function test_nothing_to_read_before_connecting() {
		delete_option( Kautkata_API::OPTION );
		$exp = time() + 900;
		$this->assertSame( 401, self::read( $exp, self::sign( $exp ) )->get_status() );
	}

	public function test_page_must_be_in_range() {
		$exp     = time() + 900;
		$request = new WP_REST_Request( 'GET', '/kautkata/v1/catalog' );
		$request->set_param( 'exp', $exp );
		$request->set_param( 'sig', self::sign( $exp ) );
		$request->set_param( 'page', Kautkata_Catalog::MAX_PAGES + 1 );
		$this->assertSame( 400, rest_do_request( $request )->get_status() );
	}
}
