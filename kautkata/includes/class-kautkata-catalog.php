<?php
/**
 * The store's products for Kautkata's catalog section: missing pictures and alt text, thin descriptions, search titles
 * and descriptions, barcodes. Read only, and only by Kautkata, with a short-lived signature made from the site's secret.
 *
 * @package Kautkata
 */

defined( 'ABSPATH' ) || exit;

/**
 * GET /?rest_route=/kautkata/v1/catalog&exp=…&sig=…&page=…
 */
class Kautkata_Catalog {

	/** Products per page. */
	const PAGE = 100;

	/** Pages Kautkata may read at most (10,000 products). */
	const MAX_PAGES = 100;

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
			'/catalog',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'rest_catalog' ),
				'permission_callback' => array( __CLASS__, 'signed' ),
				'args'                => array(
					'exp'  => array(
						'type'     => 'integer',
						'required' => true,
					),
					'sig'  => array(
						'type'              => 'string',
						'required'          => true,
						'sanitize_callback' => 'sanitize_text_field',
					),
					'page' => array(
						'type'    => 'integer',
						'default' => 1,
						'minimum' => 1,
						'maximum' => self::MAX_PAGES,
					),
				),
			)
		);
	}

	/**
	 * Only Kautkata may read the catalog: the signature must be HMAC(secret, "catalog:<site>.<exp>") and not expired.
	 *
	 * @param WP_REST_Request $request The request.
	 * @return bool
	 */
	public static function signed( $request ) {
		$site = Kautkata_API::site();
		$exp  = (int) $request->get_param( 'exp' );
		$sig  = strtolower( (string) $request->get_param( 'sig' ) );
		if ( ! $site || $exp < time() || $exp > time() + 3600 ) {
			return false;
		}
		return hash_equals( hash_hmac( 'sha256', 'catalog:' . $site['id'] . '.' . $exp, $site['secret'] ), $sig );
	}

	/**
	 * One page of published products, in the rows the report engine reads (engine/src/report/shop-catalog.ts).
	 *
	 * @param WP_REST_Request $request The request.
	 * @return WP_REST_Response
	 */
	public static function rest_catalog( $request ) {
		if ( ! function_exists( 'wc_get_product' ) ) {
			return rest_ensure_response(
				array(
					'products' => array(),
					'total'    => 0,
					'next'     => null,
				)
			);
		}
		$page  = (int) $request->get_param( 'page' );
		$query = new WP_Query(
			array(
				'post_type'      => 'product',
				'post_status'    => 'publish',
				'posts_per_page' => self::PAGE,
				'paged'          => $page,
				'orderby'        => 'title',
				'order'          => 'ASC',
				'fields'         => 'ids',
				'no_found_rows'  => false,
			)
		);
		$rows  = array();
		foreach ( $query->posts as $id ) {
			$product = wc_get_product( $id );
			if ( $product ) {
				$rows[] = self::row( $product );
			}
		}
		$more = $page < (int) $query->max_num_pages && $page < self::MAX_PAGES;
		return rest_ensure_response(
			array(
				'products' => $rows,
				'total'    => (int) $query->found_posts,
				'next'     => $more ? $page + 1 : null,
			)
		);
	}

	/**
	 * One product: title, slug, search title and description (from Yoast SEO, Rank Math or SEOPress; null when none is
	 * set, so the theme's default is used), words in the description, pictures and those without alt text, variants and
	 * those without a GTIN/EAN/UPC/ISBN.
	 *
	 * @param WC_Product $product The product.
	 * @return array
	 */
	private static function row( $product ) {
		$id     = $product->get_id();
		$images = array_filter( array_merge( array( (int) $product->get_image_id() ), array_map( 'intval', $product->get_gallery_image_ids() ) ) );
		$no_alt = 0;
		foreach ( $images as $image ) {
			if ( '' === trim( (string) get_post_meta( $image, '_wp_attachment_image_alt', true ) ) ) {
				++$no_alt;
			}
		}
		$variants = $product->is_type( 'variable' ) ? array_filter( array_map( 'wc_get_product', $product->get_children() ) ) : array( $product );
		$no_code  = 0;
		foreach ( $variants as $variant ) {
			if ( '' === self::gtin( $variant ) ) {
				++$no_code;
			}
		}
		$text = trim( wp_strip_all_tags( $product->get_description() ) );
		return array(
			't'  => $product->get_name(),
			'h'  => $product->get_slug(),
			'st' => self::meta( $id, array( '_yoast_wpseo_title', 'rank_math_title', '_seopress_titles_title' ) ),
			'sd' => self::meta( $id, array( '_yoast_wpseo_metadesc', 'rank_math_description', '_seopress_titles_desc' ) ),
			'w'  => '' === $text ? 0 : count( preg_split( '/\s+/u', $text ) ),
			'i'  => count( $images ),
			'na' => $no_alt,
			'v'  => count( $variants ),
			'nb' => $no_code,
		);
	}

	/**
	 * The product's GTIN, UPC, EAN or ISBN: WooCommerce's own field (9.2+), else the common meta keys of feed plugins.
	 *
	 * @param WC_Product $product The product or variation.
	 * @return string
	 */
	private static function gtin( $product ) {
		if ( is_callable( array( $product, 'get_global_unique_id' ) ) ) {
			$code = trim( (string) $product->get_global_unique_id() );
			if ( '' !== $code ) {
				return $code;
			}
		}
		foreach ( array( '_wpm_gtin_code', '_gtin', '_ean', '_barcode', 'hwp_product_gtin' ) as $key ) {
			$code = trim( (string) get_post_meta( $product->get_id(), $key, true ) );
			if ( '' !== $code ) {
				return $code;
			}
		}
		return '';
	}

	/**
	 * The first non-empty value of these meta keys, or null.
	 *
	 * @param int      $id   Post id.
	 * @param string[] $keys Meta keys, in order.
	 * @return string|null
	 */
	private static function meta( $id, $keys ) {
		foreach ( $keys as $key ) {
			$value = trim( (string) get_post_meta( $id, $key, true ) );
			if ( '' !== $value ) {
				return $value;
			}
		}
		return null;
	}
}
