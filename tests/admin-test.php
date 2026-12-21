<?php
/**
 * The Kautkata page in wp-admin.
 *
 * @package Kautkata
 */

/**
 * Kautkata_Admin.
 */
class Kautkata_Admin_Test extends WP_UnitTestCase {

	/**
	 * Signs in as a user with this role.
	 *
	 * @param string $role Role.
	 */
	private function sign_in( $role ) {
		wp_set_current_user( self::factory()->user->create( array( 'role' => $role ) ) );
	}

	/**
	 * The page's HTML.
	 *
	 * @return string
	 */
	private static function page() {
		ob_start();
		Kautkata_Admin::render();
		return (string) ob_get_clean();
	}

	public function test_has_its_own_top_level_menu_for_administrators() {
		global $menu;
		$this->sign_in( 'administrator' );
		set_current_screen( 'dashboard' );
		Kautkata_Admin::menu();

		$entry = null;
		foreach ( (array) $menu as $item ) {
			if ( 'kautkata' === $item[2] ) {
				$entry = $item;
			}
		}
		$this->assertNotNull( $entry, 'a top-level Kautkata menu' );
		$this->assertSame( 'Kautkata', $entry[0] );
		$this->assertSame( 'manage_options', $entry[1] );
		$this->assertStringStartsWith( 'data:image/svg+xml;base64,', $entry[6] );
		$this->assertStringContainsString( '<svg', base64_decode( substr( $entry[6], strlen( 'data:image/svg+xml;base64,' ) ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
	}

	public function test_plugin_list_links_to_the_page() {
		$links = Kautkata_Admin::action_links( array( 'deactivate' => '<a>Deactivate</a>' ) );
		$this->assertStringContainsString( 'admin.php?page=kautkata', $links[0] );
		$this->assertStringContainsString( 'Inspect site', $links[0] );
	}

	public function test_shows_the_connect_form_first() {
		$this->sign_in( 'administrator' );
		$html = self::page();
		$this->assertStringContainsString( 'Connect your site', $html );
		$this->assertStringContainsString( 'name="kautkata_agree"', $html );
		$this->assertStringContainsString( 'name="action" value="kautkata_connect"', $html );
		$this->assertStringContainsString( 'name="_wpnonce"', $html );
		$this->assertStringNotContainsString( '<iframe', $html );
	}

	/**
	 * A connected site.
	 */
	private function connected() {
		update_option(
			Kautkata_API::OPTION,
			array(
				'id'        => str_repeat( 'a', 32 ),
				'secret'    => str_repeat( 'b', 64 ),
				'connected' => true,
				'domain'    => 'example.org',
			)
		);
	}

	public function test_draws_the_dashboard_in_the_page_once_connected() {
		$this->sign_in( 'administrator' );
		$this->connected();
		$html = self::page();
		$this->assertStringNotContainsString( '<iframe', $html, 'WordPress.org allows no iframe of the dashboard' );
		$this->assertStringNotContainsString( 'app.kautkata.com', $html, 'the browser talks only to this site' );
		$this->assertStringContainsString( '<div id="kautkata-app"', $html );
		$this->assertMatchesRegularExpression( '#data-api="[^"]*kautkata(/|%2F)v1(/|%2F)app"#', $html );
		$this->assertMatchesRegularExpression( '#data-nonce="[0-9a-f]{10}"#', $html );
		$this->assertStringContainsString( 'Connected to Kautkata as example.org.', $html );
		$this->assertStringContainsString( 'value="kautkata_disconnect"', $html );
		$this->assertStringNotContainsString( 'name="kautkata_agree"', $html );
	}

	public function test_loads_the_dashboard_script_only_on_its_page_once_connected() {
		$this->sign_in( 'administrator' );
		Kautkata_Admin::assets( 'toplevel_page_kautkata' );
		$this->assertTrue( wp_style_is( 'kautkata-admin' ) );
		$this->assertFalse( wp_style_is( 'kautkata-dashboard' ), 'not before connecting' );

		$this->connected();
		Kautkata_Admin::assets( 'index.php' );
		$this->assertFalse( wp_style_is( 'kautkata-dashboard' ), 'not on other pages' );

		Kautkata_Admin::assets( 'toplevel_page_kautkata' );
		$this->assertTrue( wp_style_is( 'kautkata-dashboard' ) );
		ob_start();
		wp_script_modules()->print_enqueued_script_modules();
		$this->assertMatchesRegularExpression( '#<script[^>]* src="[^"]*assets/dashboard/dashboard\.js\?ver=' . preg_quote( KAUTKATA_VERSION, '#' ) . '" type="module"#', (string) ob_get_clean() );
	}

	public function test_editors_see_nothing() {
		$this->sign_in( 'editor' );
		$this->assertSame( '', self::page() );
	}

	public function test_shows_why_a_connect_failed() {
		$this->sign_in( 'administrator' );
		$_GET['kautkata_error'] = 'verify';
		$html                   = self::page();
		unset( $_GET['kautkata_error'] );
		$this->assertStringContainsString( 'could not reach this site', $html );
	}
}
