<?php
/**
 * Connecting to kautkata.com, the verify callback and the dashboard token.
 *
 * @package Kautkata
 */

/**
 * Kautkata_API.
 */
class Kautkata_API_Test extends WP_UnitTestCase {

	/**
	 * Requests the plugin sent, as [url, args].
	 *
	 * @var array
	 */
	private $sent = array();

	/**
	 * Clean state for every test.
	 */
	public function set_up() {
		parent::set_up();
		$this->sent = array();
		delete_option( Kautkata_API::OPTION );
		delete_transient( 'kautkata_verify' );
		do_action( 'rest_api_init' );
	}

	/**
	 * Answers the plugin's request to kautkata.com with $reply instead of sending it.
	 *
	 * @param array|WP_Error|callable $reply A response, an error, or a function of (url, args) returning one.
	 */
	private function reply_with( $reply ) {
		add_filter(
			'pre_http_request',
			function ( $pre, $args, $url ) use ( $reply ) {
				$this->sent[] = array( $url, $args );
				return is_callable( $reply ) ? $reply( $url, $args ) : $reply;
			},
			10,
			3
		);
	}

	/**
	 * A kautkata.com answer.
	 *
	 * @param mixed $body JSON body, or a raw string.
	 * @return array
	 */
	private static function answer( $body ) {
		return array(
			'headers'  => array(),
			'body'     => is_string( $body ) ? $body : wp_json_encode( $body ),
			'response' => array(
				'code'    => 200,
				'message' => 'OK',
			),
			'cookies'  => array(),
		);
	}

	/**
	 * Calls the verify route like kautkata.com does.
	 *
	 * @param string $nonce The nonce.
	 * @return WP_REST_Response
	 */
	private static function verify( $nonce ) {
		$request = new WP_REST_Request( 'GET', '/kautkata/v1/verify' );
		$request->set_param( 'nonce', $nonce );
		return rest_do_request( $request );
	}

	public function test_not_connected_until_connect() {
		$this->assertNull( Kautkata_API::site() );
	}

	public function test_connect_sends_the_site_and_saves_it() {
		$this->reply_with(
			self::answer(
				array(
					'ok'     => true,
					'domain' => 'example.org',
				)
			)
		);

		$this->assertTrue( Kautkata_API::connect( 'owner@example.org' ) );

		$this->assertCount( 1, $this->sent );
		list( $url, $args ) = $this->sent[0];
		$this->assertSame( 'https://kautkata.com/api/wordpress/connect', $url );
		$this->assertSame( 'POST', $args['method'] );
		$body = json_decode( $args['body'], true );
		$this->assertMatchesRegularExpression( '/^[0-9a-f]{32}$/', $body['site'] );
		$this->assertMatchesRegularExpression( '/^[0-9a-f]{64}$/', $body['secret'] );
		$this->assertSame( home_url( '/' ), $body['home'] );
		$this->assertSame( admin_url(), $body['admin'] );
		$this->assertSame( 'owner@example.org', $body['email'] );
		$this->assertTrue( $body['agree'] );

		$site = Kautkata_API::site();
		$this->assertSame( $body['site'], $site['id'] );
		$this->assertSame( $body['secret'], $site['secret'] );
		$this->assertSame( 'example.org', $site['domain'] );
		$this->assertFalse( get_transient( 'kautkata_verify' ), 'the verify window closes after connecting' );
	}

	public function test_each_connect_makes_a_new_key() {
		$this->reply_with( self::answer( array( 'ok' => true ) ) );
		Kautkata_API::connect( 'owner@example.org' );
		$first = Kautkata_API::site();
		Kautkata_API::connect( 'owner@example.org' );
		$second = Kautkata_API::site();
		$this->assertNotSame( $first['id'], $second['id'] );
		$this->assertNotSame( $first['secret'], $second['secret'] );
	}

	public function test_connect_passes_on_kautkatas_error() {
		$this->reply_with(
			self::answer(
				array(
					'ok'    => false,
					'error' => 'too_many',
				)
			)
		);
		$result = Kautkata_API::connect( 'owner@example.org' );
		$this->assertWPError( $result );
		$this->assertSame( 'kautkata_too_many', $result->get_error_code() );
		$this->assertNull( Kautkata_API::site(), 'a refused connect leaves the site unconnected' );
	}

	public function test_connect_network_error() {
		$this->reply_with( new WP_Error( 'http_request_failed', 'timed out' ) );
		$result = Kautkata_API::connect( 'owner@example.org' );
		$this->assertSame( 'kautkata_network', $result->get_error_code() );
		$this->assertNull( Kautkata_API::site() );
	}

	public function test_connect_unreadable_answer() {
		$this->reply_with( self::answer( '<html>502</html>' ) );
		$this->assertSame( 'kautkata_server', Kautkata_API::connect( 'owner@example.org' )->get_error_code() );
	}

	public function test_verify_answers_only_while_connecting() {
		$this->assertSame( 404, self::verify( str_repeat( 'a', 32 ) )->get_status() );
	}

	public function test_verify_signs_the_nonce_during_connect() {
		$nonce  = 'n0nce_' . str_repeat( 'x', 26 );
		$during = null;
		$this->reply_with(
			function () use ( $nonce, &$during ) {
				$during = self::verify( $nonce );
				return self::answer( array( 'ok' => true ) );
			}
		);
		Kautkata_API::connect( 'owner@example.org' );
		$site = Kautkata_API::site();

		$this->assertSame( 200, $during->get_status() );
		$this->assertSame(
			array(
				'site' => $site['id'],
				'sig'  => hash_hmac( 'sha256', 'verify:' . $nonce, $site['secret'] ),
			),
			$during->get_data()
		);
		$this->assertSame( 404, self::verify( $nonce )->get_status(), 'closed again after connecting' );
	}

	public function test_verify_refuses_odd_nonces() {
		$statuses = array();
		$this->reply_with(
			function () use ( &$statuses ) {
				foreach ( array( 'short', str_repeat( 'a', 41 ), 'has space in it 12345678', '../../etc/passwd/aaaaaaaa' ) as $nonce ) {
					$statuses[] = self::verify( $nonce )->get_status();
				}
				return self::answer( array( 'ok' => true ) );
			}
		);
		Kautkata_API::connect( 'owner@example.org' );
		$this->assertSame( array( 404, 404, 404, 404 ), $statuses );
	}

	public function test_token_is_signed_and_expires() {
		$site = array(
			'id'     => str_repeat( 'a', 32 ),
			'secret' => str_repeat( 'b', 64 ),
		);
		list( $id, $exp, $sig ) = explode( '.', Kautkata_API::token( $site ) );
		$this->assertSame( $site['id'], $id );
		$this->assertEqualsWithDelta( time() + Kautkata_API::TOKEN_LIFE, (int) $exp, 5 );
		$this->assertSame( hash_hmac( 'sha256', 'open:' . $id . '.' . $exp, $site['secret'] ), $sig );
	}

	public function test_disconnect_forgets_the_key() {
		$this->reply_with( self::answer( array( 'ok' => true ) ) );
		Kautkata_API::connect( 'owner@example.org' );
		Kautkata_API::disconnect();
		$this->assertNull( Kautkata_API::site() );
		$this->assertFalse( get_option( Kautkata_API::OPTION ) );
	}

	/**
	 * Connects, with kautkata.com answering ok.
	 *
	 * @return array The site.
	 */
	private function connect_site() {
		update_option(
			Kautkata_API::OPTION,
			array(
				'id'        => str_repeat( 'c', 32 ),
				'secret'    => str_repeat( 'd', 64 ),
				'connected' => true,
			)
		);
		return Kautkata_API::site();
	}

	public function test_app_asks_with_a_signed_token() {
		$site = $this->connect_site();
		$this->reply_with( self::answer( array( 'dashboard' => array( 'host' => 'example.org' ) ) ) );

		$this->assertSame( 'example.org', Kautkata_API::app( $site, 'GET' )['dashboard']['host'] );

		list( $url, $args ) = $this->sent[0];
		$this->assertStringStartsWith( 'https://app.kautkata.com/api/wordpress?locale=', $url );
		$this->assertSame( 'GET', $args['method'] );
		$this->assertEmpty( isset( $args['body'] ) ? $args['body'] : null );
		list( $id, $exp, $sig ) = explode( '.', $args['headers']['X-Kautkata-Token'] );
		$this->assertSame( $site['id'], $id );
		$this->assertGreaterThan( time(), (int) $exp );
		$this->assertSame( hash_hmac( 'sha256', 'open:' . $id . '.' . $exp, $site['secret'] ), $sig );
	}

	public function test_app_posts_the_fields() {
		$site = $this->connect_site();
		$this->reply_with( self::answer( array( 'error' => null ) ) );
		Kautkata_API::app( $site, 'POST', array( 'intent' => 'buy' ) );
		$this->assertSame( 'POST', $this->sent[0][1]['method'] );
		$this->assertSame( array( 'intent' => 'buy' ), $this->sent[0][1]['body'] );
	}

	public function test_app_errors() {
		$site = $this->connect_site();
		$this->reply_with(
			array(
				'headers'  => array(),
				'body'     => '{"error":"token"}',
				'response' => array( 'code' => 401 ),
				'cookies'  => array(),
			)
		);
		$this->assertSame( 'kautkata_token', Kautkata_API::app( $site, 'GET' )->get_error_code() );
	}

	public function test_app_server_error() {
		$site = $this->connect_site();
		$this->reply_with(
			array(
				'headers'  => array(),
				'body'     => '<html>Bad gateway</html>',
				'response' => array( 'code' => 502 ),
				'cookies'  => array(),
			)
		);
		$this->assertSame( 'kautkata_server', Kautkata_API::app( $site, 'GET' )->get_error_code() );
	}

	public function test_app_network_error() {
		$site = $this->connect_site();
		$this->reply_with( new WP_Error( 'http_request_failed', 'timeout' ) );
		$this->assertSame( 'kautkata_network', Kautkata_API::app( $site, 'GET' )->get_error_code() );
	}
}
