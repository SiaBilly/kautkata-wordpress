<?php
/**
 * The REST route the dashboard talks to: kautkata/v1/app.
 *
 * @package Kautkata
 */

/**
 * Kautkata_Dashboard.
 */
class Kautkata_Dashboard_Test extends WP_UnitTestCase {

	/**
	 * Requests sent to the app: [ url, args ].
	 *
	 * @var array
	 */
	private $sent = array();

	/**
	 * Hooks the REST server up.
	 */
	public function set_up() {
		parent::set_up();
		global $wp_rest_server;
		$wp_rest_server = new WP_REST_Server();
		do_action( 'rest_api_init', $wp_rest_server );
		$this->sent = array();
	}

	/**
	 * Unhooks it.
	 */
	public function tear_down() {
		global $wp_rest_server;
		$wp_rest_server = null;
		parent::tear_down();
	}

	/**
	 * A connected site whose app calls answer $code with $body.
	 *
	 * @param int    $code HTTP status.
	 * @param string $body Body.
	 */
	private function connected( $code = 200, $body = '{"dashboard":{"host":"example.org"}}' ) {
		update_option(
			Kautkata_API::OPTION,
			array(
				'id'        => str_repeat( 'a', 32 ),
				'secret'    => str_repeat( 'b', 64 ),
				'connected' => true,
				'domain'    => 'example.org',
			)
		);
		add_filter(
			'pre_http_request',
			function ( $pre, $args, $url ) use ( $code, $body ) {
				$this->sent[] = array( $url, $args );
				return array(
					'headers'  => array(),
					'body'     => $body,
					'response' => array( 'code' => $code ),
					'cookies'  => array(),
				);
			},
			10,
			3
		);
	}

	/**
	 * Calls the route.
	 *
	 * @param string $method GET or POST.
	 * @param array  $params Body fields.
	 * @return WP_REST_Response
	 */
	private static function call( $method, $params = array() ) {
		$request = new WP_REST_Request( $method, '/kautkata/v1/app' );
		foreach ( $params as $name => $value ) {
			$request->set_body_params( array_merge( $request->get_body_params(), array( $name => $value ) ) );
		}
		return rest_get_server()->dispatch( $request );
	}

	public function test_only_administrators() {
		$this->connected();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'editor' ) ) );
		$this->assertSame( 403, self::call( 'GET' )->get_status() );
		wp_set_current_user( 0 );
		$this->assertSame( 401, self::call( 'GET' )->get_status() );
		$this->assertCount( 0, $this->sent, 'nothing reaches the app' );
	}

	public function test_passes_the_dashboard_on() {
		$this->connected();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$response = self::call( 'GET' );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( 'example.org', $response->get_data()['dashboard']['host'] );
		$this->assertStringStartsWith( 'https://app.kautkata.com/api/wordpress?locale=', $this->sent[0][0] );
	}

	public function test_posts_only_known_fields_cleaned() {
		$this->connected( 200, '{"error":null}' );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		self::call(
			'POST',
			array(
				'intent'   => 'Buy',
				'domain'   => " <b>rival.com</b>\n",
				'pages'    => "/a\n/b<script>",
				'password' => ' pa<ss ',
				'shop'     => 'someone-else.myshopify.com',
				'only'     => array( 'dns' ),
			)
		);
		$this->assertSame(
			array(
				'intent'   => 'buy',
				'domain'   => 'rival.com',
				'pages'    => "/a\n/b",
				'password' => ' pa<ss ',
			),
			$this->sent[0][1]['body']
		);
	}

	public function test_errors_become_wp_errors() {
		$this->connected( 401, '{"error":"token"}' );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$response = self::call( 'GET' );
		$this->assertSame( 401, $response->get_status() );
		$this->assertSame( 'kautkata_token', $response->get_data()['code'] );
	}

	public function test_server_errors_are_502() {
		$this->connected( 500, 'oops' );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$response = self::call( 'POST', array( 'intent' => 'buy' ) );
		$this->assertSame( 502, $response->get_status() );
		$this->assertNotEmpty( $response->get_data()['message'] );
	}

	public function test_not_connected() {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$this->assertSame( 401, self::call( 'GET' )->get_status() );
	}
}
