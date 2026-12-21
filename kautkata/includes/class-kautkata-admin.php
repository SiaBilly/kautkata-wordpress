<?php
/**
 * The Kautkata page in wp-admin: connect the site once, then the Kautkata dashboard.
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

/**
 * Its own top-level admin page.
 */
class Kautkata_Admin {

	const SLUG = 'kautkata';

	/**
	 * Hooks.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 60 );
		add_action( 'admin_post_kautkata_connect', array( __CLASS__, 'handle_connect' ) );
		add_action( 'admin_post_kautkata_disconnect', array( __CLASS__, 'handle_disconnect' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'rest_api_init', array( 'Kautkata_API', 'register_routes' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( KAUTKATA_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/**
	 * Who may use it: administrators.
	 *
	 * @return string
	 */
	private static function capability() {
		return 'manage_options';
	}

	/**
	 * The page's URL.
	 *
	 * @return string
	 */
	private static function url() {
		return admin_url( 'admin.php?page=' . self::SLUG );
	}

	/**
	 * Adds the page.
	 */
	public static function menu() {
		add_menu_page( __( 'Site inspection', 'kautkata' ), __( 'Kautkata', 'kautkata' ), self::capability(), self::SLUG, array( __CLASS__, 'render' ), self::icon(), 81 );
	}

	/**
	 * The menu icon: the Kautkata mark as an SVG data URI, which wp-admin recolours to fit the colour scheme.
	 *
	 * @return string
	 */
	private static function icon() {
		$svg = (string) file_get_contents( KAUTKATA_DIR . 'assets/mark.svg' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file of this plugin.
		return 'data:image/svg+xml;base64,' . base64_encode( str_replace( '#0D3940', 'black', $svg ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- the data URI add_menu_page expects.
	}

	/**
	 * "Inspect site" next to Deactivate.
	 *
	 * @param array $links Existing links.
	 * @return array
	 */
	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( self::url() ) . '">' . esc_html__( 'Inspect site', 'kautkata' ) . '</a>' );
		return $links;
	}

	/**
	 * Styles for the page.
	 *
	 * @param string $hook Current admin page.
	 */
	public static function assets( $hook ) {
		if ( false === strpos( $hook, self::SLUG ) ) {
			return;
		}
		wp_enqueue_style( 'kautkata-admin', KAUTKATA_URL . 'assets/admin.css', array(), KAUTKATA_VERSION );
		if ( Kautkata_API::site() ) {
			wp_enqueue_style( 'kautkata-dashboard', KAUTKATA_URL . 'assets/dashboard/dashboard.css', array(), KAUTKATA_VERSION );
			wp_enqueue_script_module( 'kautkata-dashboard', KAUTKATA_URL . 'assets/dashboard/dashboard.js', array(), KAUTKATA_VERSION );
		}
	}

	/**
	 * Connect: registers the site with kautkata.com.
	 */
	public static function handle_connect() {
		if ( ! current_user_can( self::capability() ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'kautkata' ), 403 );
		}
		check_admin_referer( 'kautkata_connect' );

		$email = isset( $_POST['kautkata_email'] ) ? sanitize_email( wp_unslash( $_POST['kautkata_email'] ) ) : '';
		$error = '';
		if ( empty( $_POST['kautkata_agree'] ) ) {
			$error = 'agree';
		} elseif ( ! is_email( $email ) ) {
			$error = 'email';
		} else {
			$result = Kautkata_API::connect( $email );
			if ( is_wp_error( $result ) ) {
				$error = substr( $result->get_error_code(), strlen( 'kautkata_' ) );
			}
		}
		wp_safe_redirect( add_query_arg( $error ? array( 'kautkata_error' => $error ) : array(), self::url() ) );
		exit;
	}

	/**
	 * Disconnect: forgets the site's key here.
	 */
	public static function handle_disconnect() {
		if ( ! current_user_can( self::capability() ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'kautkata' ), 403 );
		}
		check_admin_referer( 'kautkata_disconnect' );
		Kautkata_API::disconnect();
		wp_safe_redirect( self::url() );
		exit;
	}

	/**
	 * Text for an error code from the form or kautkata.com.
	 *
	 * @param string $code Error code.
	 * @return string
	 */
	public static function error_text( $code ) {
		switch ( $code ) {
			case 'agree':
				return __( 'Please tick the box to agree first.', 'kautkata' );
			case 'email':
				return __( 'Please enter a valid email address.', 'kautkata' );
			case 'address':
				return __( 'Kautkata could not use this site’s address. It needs a public domain name, not localhost or an IP address.', 'kautkata' );
			case 'verify':
				return __( 'Kautkata could not reach this site to confirm the connection. The site must be public, and its REST API (/wp-json/) must not be blocked by a security plugin or firewall.', 'kautkata' );
			case 'too_many':
				return __( 'Too many tries for now. Please try again in an hour.', 'kautkata' );
			case 'network':
				return __( 'Could not reach kautkata.com from this server. Please try again in a few minutes.', 'kautkata' );
			case 'token':
				return __( 'Kautkata no longer knows this site. Disconnect below and connect again.', 'kautkata' );
			default:
				return __( 'Something went wrong on kautkata.com. Please try again in a few minutes.', 'kautkata' );
		}
	}

	/**
	 * The page: the connect form, or the dashboard.
	 */
	public static function render() {
		if ( ! current_user_can( self::capability() ) ) {
			return;
		}
		$site = Kautkata_API::site();
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- a message code on the redirect, nothing is changed.
		$error = isset( $_GET['kautkata_error'] ) ? sanitize_key( wp_unslash( $_GET['kautkata_error'] ) ) : '';
		?>
		<div class="wrap kautkata<?php echo $site ? ' is-connected' : ''; ?>">
			<?php if ( ! $site ) : // Once connected, the dashboard's own heading is the page's. ?>
				<h1 class="kautkata-title">
					<img src="<?php echo esc_url( KAUTKATA_URL . 'assets/mark.svg' ); ?>" alt="" width="40" height="32">
					<?php esc_html_e( 'Site inspection', 'kautkata' ); ?>
				</h1>
			<?php endif; ?>
			<?php if ( $error ) : ?>
				<div class="notice notice-error"><p><?php echo esc_html( self::error_text( $error ) ); ?></p></div>
			<?php endif; ?>
			<?php if ( class_exists( 'WooCommerce' ) && 'yes' === get_option( 'woocommerce_coming_soon' ) ) : ?>
				<div class="notice notice-warning inline"><p><?php esc_html_e( 'Your site is in “coming soon” mode, so a scan sees only the coming soon page. Launch the site first for a full inspection.', 'kautkata' ); ?></p></div>
			<?php endif; ?>
			<?php
			if ( $site ) {
				self::render_dashboard( $site );
			} else {
				self::render_connect();
			}
			?>
		</div>
		<?php
	}

	/**
	 * The Kautkata dashboard, drawn here by assets/dashboard/dashboard.js from this site's REST route
	 * (Kautkata_Dashboard), and the way to disconnect.
	 *
	 * @param array $site The connected site.
	 */
	private static function render_dashboard( $site ) {
		?>
		<div id="kautkata-app"
			data-api="<?php echo esc_url( rest_url( 'kautkata/v1/app' ) ); ?>"
			data-nonce="<?php echo esc_attr( wp_create_nonce( 'wp_rest' ) ); ?>"
			data-locale="<?php echo esc_attr( get_user_locale() ); ?>"
			data-error="<?php echo esc_attr( self::error_text( 'server' ) ); ?>"></div>
		<noscript><div class="notice notice-warning inline"><p><?php esc_html_e( 'The Kautkata dashboard needs JavaScript.', 'kautkata' ); ?></p></div></noscript>
		<form class="kautkata-foot" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="kautkata_disconnect">
			<?php wp_nonce_field( 'kautkata_disconnect' ); ?>
			<?php
			/* translators: %s: the site's domain, e.g. example.com */
			echo esc_html( sprintf( __( 'Connected to Kautkata as %s.', 'kautkata' ), isset( $site['domain'] ) ? $site['domain'] : '' ) );
			?>
			<button type="submit" class="button-link"><?php esc_html_e( 'Disconnect', 'kautkata' ); ?></button>
		</form>
		<?php
	}

	/**
	 * The one-time connect form.
	 */
	private static function render_connect() {
		$user  = wp_get_current_user();
		$email = $user->user_email ? $user->user_email : get_option( 'admin_email' );
		$host  = (string) wp_parse_url( home_url(), PHP_URL_HOST );
		?>
		<p class="kautkata-lead"><?php esc_html_e( 'Kautkata checks your site from the outside, the way visitors, search engines, mail servers and AI assistants see it: email delivery, domain and DNS, speed, accessibility, security, cookies before consent, search and AI visibility, in four groups. It reads only and changes nothing.', 'kautkata' ); ?></p>
		<form class="kautkata-card" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<h2><?php esc_html_e( 'Connect your site', 'kautkata' ); ?></h2>
			<input type="hidden" name="action" value="kautkata_connect">
			<?php wp_nonce_field( 'kautkata_connect' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><?php esc_html_e( 'Site', 'kautkata' ); ?></th>
					<td><code><?php echo esc_html( $host ); ?></code></td>
				</tr>
				<tr>
					<th scope="row"><label for="kautkata_email"><?php esc_html_e( 'Email for reports', 'kautkata' ); ?></label></th>
					<td><input type="email" class="regular-text" id="kautkata_email" name="kautkata_email" value="<?php echo esc_attr( $email ); ?>" required></td>
				</tr>
			</table>
			<p>
				<label>
					<input type="checkbox" name="kautkata_agree" value="1" required>
					<?php
					echo wp_kses(
						sprintf(
							/* translators: 1: terms URL, 2: privacy policy URL */
							__( 'Send this site’s address and this email to Kautkata (kautkata.com) and show what Kautkata finds on this page. I agree to the <a href="%1$s" target="_blank" rel="noopener">terms</a> and to Kautkata emailing me about my reports (<a href="%2$s" target="_blank" rel="noopener">privacy</a>).', 'kautkata' ),
							esc_url( Kautkata_API::site_url() . '/terms' ),
							esc_url( Kautkata_API::site_url() . '/privacy' )
						),
						array(
							'a' => array(
								'href'   => array(),
								'target' => array(),
								'rel'    => array(),
							),
						)
					);
					?>
				</label>
			</p>
			<p><button type="submit" class="button button-primary"><?php esc_html_e( 'Connect', 'kautkata' ); ?></button></p>
			<p class="description"><?php esc_html_e( 'Scans are free. The optional full report is paid once on kautkata.com. No account and no subscription.', 'kautkata' ); ?></p>
		</form>
		<?php
	}
}
