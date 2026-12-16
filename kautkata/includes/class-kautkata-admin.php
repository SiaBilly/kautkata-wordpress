<?php
/**
 * The Kautkata page in wp-admin: start a free scan, follow it, read the summary.
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

/**
 * Admin page under WooCommerce (or Tools, without WooCommerce).
 */
class Kautkata_Admin {

	const SLUG   = 'kautkata';
	const OPTION = 'kautkata_scans';
	const KEEP   = 10;

	/**
	 * Hooks.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 60 );
		add_action( 'admin_post_kautkata_scan', array( __CLASS__, 'start_scan' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( KAUTKATA_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/**
	 * Who may scan: shop managers with WooCommerce, administrators without it.
	 *
	 * @return string
	 */
	private static function capability() {
		return class_exists( 'WooCommerce' ) ? 'manage_woocommerce' : 'manage_options';
	}

	/**
	 * The page's URL.
	 *
	 * @return string
	 */
	private static function url() {
		return admin_url( ( class_exists( 'WooCommerce' ) ? 'admin.php' : 'tools.php' ) . '?page=' . self::SLUG );
	}

	/**
	 * Adds the page.
	 */
	public static function menu() {
		$title = __( 'Store inspection', 'kautkata' );
		if ( class_exists( 'WooCommerce' ) ) {
			add_submenu_page( 'woocommerce', $title, __( 'Kautkata', 'kautkata' ), self::capability(), self::SLUG, array( __CLASS__, 'render' ) );
		} else {
			add_management_page( $title, __( 'Kautkata', 'kautkata' ), self::capability(), self::SLUG, array( __CLASS__, 'render' ) );
		}
	}

	/**
	 * "Inspect store" next to Deactivate.
	 *
	 * @param array $links Existing links.
	 * @return array
	 */
	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( self::url() ) . '">' . esc_html__( 'Inspect store', 'kautkata' ) . '</a>' );
		return $links;
	}

	/**
	 * Styles, and a reload every 20 seconds while a scan runs.
	 *
	 * @param string $hook Current admin page.
	 */
	public static function assets( $hook ) {
		if ( false === strpos( $hook, self::SLUG ) ) {
			return;
		}
		wp_enqueue_style( 'kautkata-admin', KAUTKATA_URL . 'assets/admin.css', array(), KAUTKATA_VERSION );
		wp_enqueue_script( 'kautkata-admin', KAUTKATA_URL . 'assets/admin.js', array(), KAUTKATA_VERSION, true );
	}

	/**
	 * The store's host name, as kautkata.com expects it.
	 *
	 * @return string
	 */
	private static function store_domain() {
		$host = (string) wp_parse_url( home_url(), PHP_URL_HOST );
		return preg_replace( '/^www\./', '', strtolower( $host ) );
	}

	/**
	 * Earlier scans, newest first.
	 *
	 * @return array[] Each with id, domain and at.
	 */
	private static function scans() {
		$scans = get_option( self::OPTION, array() );
		return is_array( $scans ) ? array_values( array_filter( $scans, static fn( $s ) => is_array( $s ) && isset( $s['id'] ) && Kautkata_API::is_id( $s['id'] ) ) ) : array();
	}

	/**
	 * Handles the form: orders the free summary and goes back to the page.
	 */
	public static function start_scan() {
		if ( ! current_user_can( self::capability() ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'kautkata' ), 403 );
		}
		check_admin_referer( 'kautkata_scan' );

		$email = isset( $_POST['kautkata_email'] ) ? sanitize_email( wp_unslash( $_POST['kautkata_email'] ) ) : '';
		$agree = ! empty( $_POST['kautkata_agree'] );
		$error = '';
		if ( ! $agree ) {
			$error = 'agree';
		} elseif ( ! is_email( $email ) ) {
			$error = 'email';
		} else {
			$domain = self::store_domain();
			$id     = Kautkata_API::order_summary( $domain, $email );
			if ( is_wp_error( $id ) ) {
				$error = substr( $id->get_error_code(), strlen( 'kautkata_' ) );
			} else {
				$scans = self::scans();
				array_unshift(
					$scans,
					array(
						'id'     => $id,
						'domain' => $domain,
						'at'     => gmdate( 'c' ),
					)
				);
				update_option( self::OPTION, array_slice( $scans, 0, self::KEEP ), false );
				update_option( 'kautkata_email', $email, false );
			}
		}
		$args = $error ? array( 'kautkata_error' => $error ) : array();
		wp_safe_redirect( add_query_arg( $args, self::url() ) );
		exit;
	}

	/**
	 * Text for an error code from the form or the API.
	 *
	 * @param string $code Error code.
	 * @return string
	 */
	private static function error_text( $code ) {
		switch ( $code ) {
			case 'agree':
				return __( 'Please tick the box to agree first.', 'kautkata' );
			case 'email':
				return __( 'Please enter a valid email address.', 'kautkata' );
			case 'address':
				return __( 'kautkata.com could not use this site’s address. A scan needs a public domain name, not localhost or an IP address.', 'kautkata' );
			case 'too_many':
			case 'too_many_store':
				return __( 'This store has had several scans today. Please try again tomorrow.', 'kautkata' );
			case 'network':
				return __( 'Could not reach kautkata.com from this server. Please try again in a few minutes.', 'kautkata' );
			default:
				return __( 'Something went wrong on kautkata.com. Please try again in a few minutes.', 'kautkata' );
		}
	}

	/**
	 * The page.
	 */
	public static function render() {
		if ( ! current_user_can( self::capability() ) ) {
			return;
		}
		$scans  = self::scans();
		$latest = $scans ? $scans[0] : null;
		$status = $latest ? Kautkata_API::status( $latest['id'] ) : null;
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- a message code on the redirect, nothing is changed.
		$error = isset( $_GET['kautkata_error'] ) ? sanitize_key( wp_unslash( $_GET['kautkata_error'] ) ) : '';
		$state = is_array( $status ) && isset( $status['status'] ) ? (string) $status['status'] : '';
		$busy  = in_array( $state, array( 'queued', 'running' ), true );
		?>
		<div class="wrap kautkata"<?php echo $busy ? ' data-kautkata-refresh="20"' : ''; ?>>
			<h1 class="kautkata-title">
				<img src="<?php echo esc_url( KAUTKATA_URL . 'assets/mark.svg' ); ?>" alt="" width="40" height="32">
				<?php esc_html_e( 'Store inspection', 'kautkata' ); ?>
			</h1>
			<p class="kautkata-lead"><?php esc_html_e( 'Kautkata checks your store from the outside, the way customers, search engines, mail servers and AI assistants see it: email delivery, domain and DNS, speed, accessibility, security, cookies before consent, search and AI visibility. It reads only and changes nothing.', 'kautkata' ); ?></p>

			<?php if ( $error ) : ?>
				<div class="notice notice-error"><p><?php echo esc_html( self::error_text( $error ) ); ?></p></div>
			<?php endif; ?>

			<?php if ( 'yes' === get_option( 'woocommerce_coming_soon' ) ) : ?>
				<div class="notice notice-warning inline"><p><?php esc_html_e( 'Your store is in “coming soon” mode, so a scan sees only the coming soon page. Launch the store first for a full inspection.', 'kautkata' ); ?></p></div>
			<?php endif; ?>

			<?php
			if ( $latest ) {
				self::render_status( $latest, $status );
			}
			if ( ! $busy ) {
				self::render_form( (bool) $latest );
			}
			if ( count( $scans ) > 1 ) {
				self::render_history( array_slice( $scans, 1 ) );
			}
			?>
		</div>
		<?php
	}

	/**
	 * The latest scan: waiting, running, or its summary.
	 *
	 * @param array          $scan   Stored scan.
	 * @param array|WP_Error $status From the API.
	 */
	private static function render_status( $scan, $status ) {
		$page = Kautkata_API::page_url( $scan['id'] );
		echo '<div class="kautkata-card">';
		/* translators: %s: the store's domain, e.g. example.com */
		echo '<h2>' . esc_html( sprintf( __( 'Latest scan of %s', 'kautkata' ), $scan['domain'] ) ) . '</h2>';

		if ( is_wp_error( $status ) ) {
			echo '<p>' . esc_html( self::error_text( substr( $status->get_error_code(), strlen( 'kautkata_' ) ) ) ) . '</p>';
			echo '</div>';
			return;
		}

		switch ( $status['status'] ) {
			case 'queued':
				$ahead = isset( $status['ahead'] ) ? (int) $status['ahead'] : 0;
				echo '<p class="kautkata-state">';
				/* translators: %d: number of scans waiting before this one */
				echo $ahead ? esc_html( sprintf( _n( 'In the queue, %d scan ahead.', 'In the queue, %d scans ahead.', $ahead, 'kautkata' ), $ahead ) ) : esc_html__( 'In the queue, next up.', 'kautkata' );
				echo '</p>';
				self::render_wait( $status );
				break;
			case 'running':
				echo '<p class="kautkata-state"><span class="spinner is-active"></span>' . esc_html__( 'Scanning your store now.', 'kautkata' ) . '</p>';
				self::render_wait( $status );
				break;
			case 'ready':
				self::render_summary( $status, $page, $scan['id'] );
				break;
			case 'expired':
				echo '<p>' . esc_html__( 'This summary is no longer online. Start a new scan below.', 'kautkata' ) . '</p>';
				break;
			default:
				echo '<p>' . esc_html__( 'This scan could not be finished. You can try again below; if it keeps failing, please write to support@kautkata.com.', 'kautkata' ) . '</p>';
		}
		echo '</div>';
	}

	/**
	 * About how long until the summary is ready.
	 *
	 * @param array $status From the API.
	 */
	private static function render_wait( $status ) {
		$minutes = isset( $status['minutes'] ) ? (int) $status['minutes'] : 0;
		echo '<p>';
		if ( $minutes > 0 ) {
			/* translators: %d: minutes */
			echo esc_html( sprintf( _n( 'Ready in about %d minute. This page updates by itself, and the link is also sent by email.', 'Ready in about %d minutes. This page updates by itself, and the link is also sent by email.', $minutes, 'kautkata' ), $minutes ) );
		} else {
			echo esc_html__( 'This page updates by itself, and the link is also sent by email.', 'kautkata' );
		}
		echo '</p>';
	}

	/**
	 * The ready summary: counts, the top findings, and the way to the full report.
	 *
	 * @param array  $status From the API.
	 * @param string $page    The order page on kautkata.com.
	 * @param string $scan_id Order id.
	 */
	private static function render_summary( $status, $page, $scan_id ) {
		$summary = isset( $status['summary'] ) && is_array( $status['summary'] ) ? $status['summary'] : array();
		$counts  = isset( $summary['counts'] ) ? $summary['counts'] : array();
		$problem = isset( $counts['problem'] ) ? (int) $counts['problem'] : 0;
		$warn    = isset( $counts['warn'] ) ? (int) $counts['warn'] : 0;
		$ok      = isset( $counts['ok'] ) ? (int) $counts['ok'] : 0;
		?>
		<ul class="kautkata-counts">
			<li class="is-problem"><strong><?php echo esc_html( number_format_i18n( $problem ) ); ?></strong> <?php echo esc_html( _n( 'problem', 'problems', $problem, 'kautkata' ) ); ?></li>
			<li class="is-warn"><strong><?php echo esc_html( number_format_i18n( $warn ) ); ?></strong> <?php echo esc_html( _n( 'worth a look', 'worth a look', $warn, 'kautkata' ) ); ?></li>
			<li class="is-ok"><strong><?php echo esc_html( number_format_i18n( $ok ) ); ?></strong> <?php echo esc_html( _n( 'in order', 'in order', $ok, 'kautkata' ) ); ?></li>
		</ul>
		<?php
		$top = isset( $summary['top'] ) && is_array( $summary['top'] ) ? array_slice( $summary['top'], 0, 8 ) : array();
		if ( $top ) {
			echo '<h3>' . esc_html__( 'The most important findings', 'kautkata' ) . '</h3><ul class="kautkata-top">';
			foreach ( $top as $item ) {
				$class = empty( $item['problem'] ) ? 'is-warn' : 'is-problem';
				echo '<li class="' . esc_attr( $class ) . '"><span>' . esc_html( isset( $item['title'] ) ? (string) $item['title'] : '' ) . '</span> <small>' . esc_html( isset( $item['section'] ) ? (string) $item['section'] : '' ) . '</small></li>';
			}
			echo '</ul>';
		}
		?>
		<p class="kautkata-actions">
			<a class="button button-primary" href="<?php echo esc_url( $page ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Open the summary', 'kautkata' ); ?></a>
			<?php if ( ! empty( $status['pdf'] ) ) : ?>
				<a class="button" href="<?php echo esc_url( Kautkata_API::pdf_url( $scan_id ) ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Download PDF', 'kautkata' ); ?></a>
			<?php endif; ?>
		</p>
		<p class="description"><?php esc_html_e( 'The summary shows where the problems are. The full report (€19, paid once on kautkata.com) explains every finding with the exact values and files to change, as a PDF for you or your developer, with one free recheck within 30 days.', 'kautkata' ); ?></p>
		<?php
	}

	/**
	 * The form that starts a free scan.
	 *
	 * @param bool $again Whether there was an earlier scan.
	 */
	private static function render_form( $again ) {
		$domain = self::store_domain();
		$email  = get_option( 'kautkata_email', '' );
		if ( ! $email ) {
			$user  = wp_get_current_user();
			$email = $user->user_email ? $user->user_email : get_option( 'admin_email' );
		}
		?>
		<form class="kautkata-card" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<h2><?php echo $again ? esc_html__( 'Scan again', 'kautkata' ) : esc_html__( 'Start a free scan', 'kautkata' ); ?></h2>
			<input type="hidden" name="action" value="kautkata_scan">
			<?php wp_nonce_field( 'kautkata_scan' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><?php esc_html_e( 'Store', 'kautkata' ); ?></th>
					<td><code><?php echo esc_html( $domain ); ?></code></td>
				</tr>
				<tr>
					<th scope="row"><label for="kautkata_email"><?php esc_html_e( 'Email for the link', 'kautkata' ); ?></label></th>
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
							__( 'Send this store’s address and this email to kautkata.com to scan the store. I agree to the <a href="%1$s" target="_blank" rel="noopener">terms</a> and to Kautkata emailing me about this summary and the full report (<a href="%2$s" target="_blank" rel="noopener">privacy</a>).', 'kautkata' ),
							esc_url( Kautkata_API::BASE . '/terms' ),
							esc_url( Kautkata_API::BASE . '/privacy' )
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
			<p><button type="submit" class="button button-primary"><?php esc_html_e( 'Start free scan', 'kautkata' ); ?></button></p>
			<p class="description"><?php esc_html_e( 'Free. The summary takes a few minutes and stays online for 7 days. No account.', 'kautkata' ); ?></p>
		</form>
		<?php
	}

	/**
	 * Earlier scans, as links to their pages on kautkata.com.
	 *
	 * @param array[] $scans Stored scans, without the latest.
	 */
	private static function render_history( $scans ) {
		echo '<div class="kautkata-card"><h2>' . esc_html__( 'Earlier scans', 'kautkata' ) . '</h2><ul>';
		foreach ( $scans as $scan ) {
			$when = isset( $scan['at'] ) ? strtotime( (string) $scan['at'] ) : false;
			$text = $when ? wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), $when ) : $scan['id'];
			echo '<li><a href="' . esc_url( Kautkata_API::page_url( $scan['id'] ) ) . '" target="_blank" rel="noopener">' . esc_html( $text ) . '</a></li>';
		}
		echo '</ul></div>';
	}
}
