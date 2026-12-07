<?php
/**
 * Frontend CSS Generation Engine and Block Render Filter.
 *
 * @package ScreenCraft
 */

namespace ScreenCraft;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class Block_Render
 */
class Block_Render {

	/**
	 * Instance.
	 *
	 * @var Block_Render|null
	 */
	private static $instance = null;

	/**
	 * Static store for generated CSS rules grouped by media query.
	 *
	 * @var array
	 */
	public static $css_rules = array(
		'all'     => array(),
		'desktop' => array(),
		'tablet'  => array(),
		'mobile'  => array(),
	);

	/**
	 * Static store for non-cascading visibility rules (isolated per breakpoint slice).
	 *
	 * @var array
	 */
	public static $visibility_rules = array();

	/**
	 * Get singleton instance.
	 *
	 * @return Block_Render
	 */
	public static function get_instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Flag to prevent duplicate footer style output.
	 *
	 * @var bool
	 */
	private $styles_outputted = false;

	/**
	 * Constructor.
	 */
	private function __construct() {
		add_filter( 'render_block', array( $this, 'filter_render_block' ), 10, 2 );
		add_action( 'wp_footer', array( $this, 'output_frontend_styles' ), 5 );
	}

	/**
	 * Filter block rendering to inject unique class and queue responsive CSS rules.
	 *
	 * @param string $block_content Rendered block HTML.
	 * @param array  $block         Parsed block structure and attributes.
	 * @return string Modified block HTML.
	 */
	public function filter_render_block( $block_content, $block ) {
		// Zero overhead check: return immediately if empty or no responsive attributes.
		if ( empty( $block_content ) || empty( $block['attrs']['scResponsive'] ) || ! is_array( $block['attrs']['scResponsive'] ) ) {
			return $block_content;
		}

		$sc_responsive = $block['attrs']['scResponsive'];

		// Quick check: if attribute is empty array or contains no active settings, return.
		if ( empty( array_filter( $sc_responsive ) ) ) {
			return $block_content;
		}

		static $counter = 0;
		$class          = 'sc-b-' . ( ++$counter );
		$has_rules      = false;

		// Check block alignment.
		$block_align     = ! empty( $block['attrs']['align'] ) ? $block['attrs']['align'] : '';
		$is_full_or_wide = ( 'full' === $block_align || 'wide' === $block_align );
		$device_ids      = array_values( array_filter( array_map( 'sanitize_key', wp_list_pluck( Settings::get_breakpoints(), 'id' ) ) ) );

		// Process Core (Free) visibility hide rules across all active breakpoints.
		// Visibility rules are isolated to each breakpoint's exact non-overlapping slice
		// so hiding on e.g. SM Tablet (<= 860px) does NOT hide on Mobile (<= 768px).
		$hide       = ! empty( $sc_responsive['hide'] ) && is_array( $sc_responsive['hide'] ) ? $sc_responsive['hide'] : array();
		$visibility = ! empty( $sc_responsive['visibility'] ) && is_array( $sc_responsive['visibility'] ) ? $sc_responsive['visibility'] : array();
		foreach ( $device_ids as $device ) {
			if ( ! empty( $hide[ $device ] ) || ! empty( $visibility[ $device ] ) ) {
				self::add_visibility_rule( $device, ".{$class}.{$class} { display: none !important; }" );
				$has_rules = true;
			}
		}

		// Process Core (Free) responsive Spacing (Padding & Margin).
		if ( ! empty( $sc_responsive['spacing'] ) && is_array( $sc_responsive['spacing'] ) ) {
			$spacing = $sc_responsive['spacing'];

			foreach ( $device_ids as $device ) {
				$declarations = array();

				// Support both device-keyed spacing[device][type] and type-keyed spacing[type][device].
				$device_spacing = isset( $spacing[ $device ] ) && is_array( $spacing[ $device ] ) ? $spacing[ $device ] : array();

				$padding_vals = ! empty( $device_spacing['padding'] ) && is_array( $device_spacing['padding'] )
					? $device_spacing['padding']
					: ( ! empty( $spacing['padding'][ $device ] ) && is_array( $spacing['padding'][ $device ] ) ? $spacing['padding'][ $device ] : array() );

				$margin_vals = ! empty( $device_spacing['margin'] ) && is_array( $device_spacing['margin'] )
					? $device_spacing['margin']
					: ( ! empty( $spacing['margin'][ $device ] ) && is_array( $spacing['margin'][ $device ] ) ? $spacing['margin'][ $device ] : array() );

				// Physical padding & margin CSS declarations (shorthand when all 4 sides match).
				$declarations = array_merge(
					self::build_box_declarations( 'padding', $padding_vals, false ),
					self::build_box_declarations( 'margin', $margin_vals, $is_full_or_wide )
				);

				if ( ! empty( $declarations ) ) {
					// Doubled-class selector (0-2-0 specificity) to cleanly override block themes.
					self::add_rule( self::get_target_media( $device ), ".{$class}.{$class} { " . implode( ' ', $declarations ) . ' }' );
					$has_rules = true;
				}
			}
		}

		// Process Core (Free) responsive Text Align.
		if ( ! empty( $sc_responsive['textAlign'] ) && is_array( $sc_responsive['textAlign'] ) ) {
			foreach ( $device_ids as $device ) {
				if ( empty( $sc_responsive['textAlign'][ $device ] ) ) {
					continue;
				}
				$align_val = strtolower( trim( (string) $sc_responsive['textAlign'][ $device ] ) );
				if ( in_array( $align_val, array( 'left', 'center', 'right', 'justify', 'revert' ), true ) ) {
					self::add_rule( self::get_target_media( $device ), ".{$class}.{$class} { text-align: {$align_val} !important; }" );
					$has_rules = true;
				}
			}
		}

		// Allow Pro modules (e.g. Responsive Layout) to generate per-device CSS declarations.
		if ( has_filter( 'screencraft_pro_block_device_css' ) ) {
			$block_attrs = isset( $block['attrs'] ) && is_array( $block['attrs'] ) ? $block['attrs'] : array();
			foreach ( $device_ids as $device ) {
				$pro_declarations = apply_filters( 'screencraft_pro_block_device_css', array(), $block_attrs, $device );
				if ( ! empty( $pro_declarations ) && is_array( $pro_declarations ) ) {
					self::add_rule( self::get_target_media( $device ), ".{$class}.{$class} { " . implode( ' ', $pro_declarations ) . ' }' );
					$has_rules = true;
				}
			}
		}

		// Allow Pro to hook and append complex CSS rules (Flex/Grid, Backgrounds, Typography).
		$pro_css = apply_filters( 'screencraft_generated_block_css', array(), $sc_responsive, $class, $block );
		if ( ! empty( $pro_css ) && is_array( $pro_css ) ) {
			foreach ( $pro_css as $media => $rules ) {
				if ( is_array( $rules ) ) {
					foreach ( $rules as $rule ) {
						self::add_rule( $media, $rule );
						$has_rules = true;
					}
				} elseif ( is_string( $rules ) && ! empty( $rules ) ) {
					self::add_rule( $media, $rules );
					$has_rules = true;
				}
			}
		}

		// If no rules were added for this block, return untouched content.
		if ( ! $has_rules ) {
			return $block_content;
		}

		// Use native WP_HTML_Tag_Processor to add $class to all top-level visual HTML root elements.
		// Skips non-visual tags (STYLE, SCRIPT, LINK, META, NOSCRIPT, TEMPLATE) and handles
		// multi-root sibling templates cleanly without leaking into nested child elements.
		if ( class_exists( 'WP_HTML_Tag_Processor' ) ) {
			$processor       = new \WP_HTML_Tag_Processor( $block_content );
			$non_visual_tags = array( 'STYLE', 'SCRIPT', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE' );
			$void_tags       = array( 'AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR' );
			$rawtext_tags    = array( 'STYLE', 'SCRIPT' );

			$depth   = 0;
			$applied = false;

			while ( $processor->next_tag( array( 'tag_closers' => 'visit' ) ) ) {
				$tag = strtoupper( $processor->get_tag() );

				if ( $processor->is_tag_closer() ) {
					$depth = max( 0, $depth - 1 );
					continue;
				}

				$is_top_level = ( 0 === $depth );

				if ( ! in_array( $tag, $non_visual_tags, true ) && $is_top_level ) {
					$processor->add_class( $class );
					$applied = true;
				}

				if ( ! in_array( $tag, $void_tags, true ) && ! in_array( $tag, $rawtext_tags, true ) ) {
					$depth++;
				}
			}

			if ( $applied ) {
				return $processor->get_updated_html();
			}
		}

		return $block_content;
	}

	/**
	 * Build physical box-model CSS declarations (`padding` or `margin`).
	 *
	 * Uses physical properties only (no redundant logical duplicates) and collapses
	 * 4 identical sides into shorthand (`padding: ... !important;` / `margin: ... !important;`).
	 *
	 * @param string $prefix          Property prefix (`padding` or `margin`).
	 * @param array  $values          Side values keyed by `top`, `right`, `bottom`, `left`.
	 * @param bool   $skip_horizontal Whether to skip `left` and `right` (e.g. full/wide blocks).
	 * @return string[]
	 */
	private static function build_box_declarations( $prefix, $values, $skip_horizontal = false ) {
		if ( ! is_array( $values ) || empty( $values ) ) {
			return array();
		}

		$normalized = array();
		foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
			if ( $skip_horizontal && ( 'left' === $side || 'right' === $side ) ) {
				continue;
			}
			if ( isset( $values[ $side ] ) ) {
				$clean_val = self::normalize_css_value( $values[ $side ] );
				if ( '' !== $clean_val ) {
					$normalized[ $side ] = $clean_val;
				}
			}
		}

		if ( empty( $normalized ) ) {
			return array();
		}

		if (
			! $skip_horizontal &&
			4 === count( $normalized ) &&
			$normalized['top'] === $normalized['right'] &&
			$normalized['top'] === $normalized['bottom'] &&
			$normalized['top'] === $normalized['left']
		) {
			return array( "{$prefix}: {$normalized['top']} !important;" );
		}

		$declarations = array();
		foreach ( $normalized as $side => $clean_val ) {
			$declarations[] = "{$prefix}-{$side}: {$clean_val} !important;";
		}
		return $declarations;
	}

	/**
	 * Merge CSS rules sharing the same selector within a single @media bucket
	 * and format either minified (default) or readable (when SCRIPT_DEBUG is enabled).
	 *
	 * @param string[] $rules  Raw CSS rule strings.
	 * @param bool     $pretty Whether to output readable formatting.
	 * @return string
	 */
	private static function merge_media_rules( $rules, $pretty = false ) {
		if ( empty( $rules ) || ! is_array( $rules ) ) {
			return '';
		}

		$grouped     = array();
		$passthrough = array();

		foreach ( $rules as $rule ) {
			$rule = trim( (string) $rule );
			if ( '' === $rule ) {
				continue;
			}
			if ( preg_match( '/^([^{]+)\{([^}]*)\}$/s', $rule, $matches ) ) {
				$selector = preg_replace( '/\s+/', ' ', trim( $matches[1] ) );
				$body     = trim( $matches[2] );
				if ( '' === $selector || '' === $body ) {
					continue;
				}
				if ( ! isset( $grouped[ $selector ] ) ) {
					$grouped[ $selector ] = array();
				}
				foreach ( explode( ';', $body ) as $decl ) {
					$decl = trim( $decl );
					if ( '' === $decl ) {
						continue;
					}
					if ( ! $pretty ) {
						$decl = preg_replace( '/\s*:\s*/', ':', $decl );
						$decl = preg_replace( '/\s+/', ' ', $decl );
					}
					$grouped[ $selector ][] = $decl;
				}
			} else {
				$passthrough[] = $rule;
			}
		}

		$out = array();
		foreach ( $grouped as $selector => $decls ) {
			$decls = array_values( array_unique( $decls ) );
			if ( empty( $decls ) ) {
				continue;
			}
			if ( $pretty ) {
				$out[] = $selector . " {\n    " . implode( ";\n    ", $decls ) . ";\n  }";
			} else {
				$out[] = $selector . '{' . implode( ';', $decls ) . '}';
			}
		}

		foreach ( $passthrough as $extra ) {
			$out[] = $pretty ? $extra : preg_replace( '/\s+/', ' ', $extra );
		}

		return implode( $pretty ? "\n" : '', $out );
	}

	/**
	 * Map a breakpoint ID to its CSS output bucket.
	 *
	 * `desktop` acts as the unwrapped base style (`all`) so style properties
	 * naturally inherit across wider (`min-width`) and narrower (`max-width`)
	 * breakpoints unless overridden.
	 *
	 * @param string $device Breakpoint ID.
	 * @return string
	 */
	private static function get_target_media( $device ) {
		return 'desktop' === $device ? 'all' : $device;
	}

	/**
	 * Add a CSS rule to the static media query group.
	 *
	 * @param string $media Breakpoint ID (desktop, tablet, mobile, custom ID, or all).
	 * @param string $rule  CSS rule string.
	 */
	public static function add_rule( $media, $rule ) {
		$media = sanitize_key( (string) $media );
		if ( '' === $media ) {
			$media = 'all';
		}
		if ( ! isset( self::$css_rules[ $media ] ) ) {
			self::$css_rules[ $media ] = array();
		}
		self::$css_rules[ $media ][] = trim( $rule );
	}

	/**
	 * Add a non-cascading visibility rule for a specific breakpoint slice.
	 *
	 * @param string $media Breakpoint ID.
	 * @param string $rule  CSS rule string.
	 */
	public static function add_visibility_rule( $media, $rule ) {
		$media = sanitize_key( (string) $media );
		if ( '' === $media ) {
			return;
		}
		if ( ! isset( self::$visibility_rules[ $media ] ) ) {
			self::$visibility_rules[ $media ] = array();
		}
		self::$visibility_rules[ $media ][] = trim( $rule );
	}

	/**
	 * Build the @media condition string for a breakpoint.
	 *
	 * @param array $bp Breakpoint config array.
	 * @return string Media query condition without leading `@media `, or empty string.
	 */
	private static function get_media_condition( $bp ) {
		$type = isset( $bp['type'] ) ? $bp['type'] : '';
		$min  = isset( $bp['min'] ) ? absint( $bp['min'] ) : 0;
		$max  = isset( $bp['max'] ) ? absint( $bp['max'] ) : 0;

		if ( 'range' === $type || ( $min > 0 && $max > 0 ) ) {
			return '(min-width: ' . $min . 'px) and (max-width: ' . $max . 'px)';
		}
		if ( 'min' === $type || ( $min > 0 && 0 === $max ) ) {
			$w = $min > 0 ? $min : absint( $bp['width'] ?? 0 );
			return $w > 0 ? '(min-width: ' . $w . 'px)' : '';
		}
		if ( 'max' === $type || $max > 0 ) {
			$w = $max > 0 ? $max : absint( $bp['width'] ?? 0 );
			return $w > 0 ? '(max-width: ' . $w . 'px)' : '';
		}
		return '';
	}

	/**
	 * Enqueue collected frontend CSS via wp_add_inline_style() in wp_footer.
	 */
	public function output_frontend_styles() {
		$css = $this->get_frontend_css();
		if ( '' !== $css ) {
			wp_register_style( 'screencraft-dynamic', false, array(), SCREENCRAFT_VERSION );
			wp_enqueue_style( 'screencraft-dynamic' );
			wp_add_inline_style( 'screencraft-dynamic', wp_strip_all_tags( $css ) );
		}
	}

	/**
	 * Build and return minified CSS for all rendered blocks on the current page.
	 *
	 * @return string
	 */
	public function get_frontend_css() {
		$has_rules = ! empty( self::$visibility_rules );
		if ( ! $has_rules ) {
			foreach ( self::$css_rules as $rules ) {
				if ( ! empty( $rules ) ) {
					$has_rules = true;
					break;
				}
			}
		}
		if ( ! $has_rules ) {
			return '';
		}
		$breakpoints = Settings::get_breakpoints();
		$pretty      = defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG;
		$chunks      = array();

		// General (All devices).
		if ( ! empty( self::$css_rules['all'] ) ) {
			$merged = self::merge_media_rules( self::$css_rules['all'], $pretty );
			if ( '' !== $merged ) {
				$chunks[] = $merged;
			}
		}

		// Partition breakpoints for strict cascading order:
		// 1. Range breakpoints (e.g. tablet min..max)
		// 2. Min-width breakpoints sorted ASCENDING (1025px -> 1440px)
		// 3. Max-width breakpoints sorted DESCENDING (1024px -> 768px -> 480px)
		$range_bps = array();
		$min_bps   = array();
		$max_bps   = array();

		foreach ( $breakpoints as $bp ) {
			$id = isset( $bp['id'] ) ? sanitize_key( $bp['id'] ) : '';
			if ( '' === $id || empty( self::$css_rules[ $id ] ) ) {
				continue;
			}
			$type = isset( $bp['type'] ) ? $bp['type'] : '';
			$min  = isset( $bp['min'] ) ? absint( $bp['min'] ) : 0;
			$max  = isset( $bp['max'] ) ? absint( $bp['max'] ) : 0;

			if ( 'range' === $type || ( $min > 0 && $max > 0 ) ) {
				$range_bps[] = $bp;
			} elseif ( 'min' === $type || ( $min > 0 && 0 === $max ) ) {
				$bp['_sort_w'] = $min > 0 ? $min : absint( $bp['width'] ?? 0 );
				$min_bps[]     = $bp;
			} else {
				$bp['_sort_w'] = $max > 0 ? $max : absint( $bp['width'] ?? 0 );
				$max_bps[]     = $bp;
			}
		}

		usort( $min_bps, function( $a, $b ) {
			return $a['_sort_w'] <=> $b['_sort_w'];
		} );
		usort( $max_bps, function( $a, $b ) {
			return $b['_sort_w'] <=> $a['_sort_w'];
		} );

		foreach ( array_merge( $range_bps, $min_bps, $max_bps ) as $bp ) {
			$id        = sanitize_key( $bp['id'] );
			$condition = self::get_media_condition( $bp );
			if ( '' !== $condition && ! empty( self::$css_rules[ $id ] ) ) {
				$rules_str = self::merge_media_rules( self::$css_rules[ $id ], $pretty );
				if ( '' !== $rules_str ) {
					$chunks[] = $pretty
						? "@media {$condition} {\n{$rules_str}\n}"
						: "@media {$condition}{{$rules_str}}";
				}
			}
		}

		// Emit isolated (non-overlapping) media queries for visibility rules across all breakpoints.
		if ( ! empty( self::$visibility_rules ) ) {
			$all_range = array();
			$all_min   = array();
			$all_max   = array();

			foreach ( $breakpoints as $bp ) {
				$id = isset( $bp['id'] ) ? sanitize_key( $bp['id'] ) : '';
				if ( '' === $id ) {
					continue;
				}
				$type = isset( $bp['type'] ) ? $bp['type'] : '';
				$min  = isset( $bp['min'] ) ? absint( $bp['min'] ) : 0;
				$max  = isset( $bp['max'] ) ? absint( $bp['max'] ) : 0;

				if ( 'range' === $type || ( $min > 0 && $max > 0 ) ) {
					$all_range[] = $bp;
				} elseif ( 'min' === $type || ( $min > 0 && 0 === $max ) ) {
					$bp['_sort_w'] = $min > 0 ? $min : absint( $bp['width'] ?? 0 );
					$all_min[]     = $bp;
				} else {
					$bp['_sort_w'] = $max > 0 ? $max : absint( $bp['width'] ?? 0 );
					$all_max[]     = $bp;
				}
			}

			usort( $all_min, function( $a, $b ) {
				return $a['_sort_w'] <=> $b['_sort_w'];
			} );
			usort( $all_max, function( $a, $b ) {
				return $b['_sort_w'] <=> $a['_sort_w'];
			} );

			foreach ( $all_range as $bp ) {
				$id = sanitize_key( $bp['id'] );
				if ( empty( self::$visibility_rules[ $id ] ) ) {
					continue;
				}
				$condition = self::get_media_condition( $bp );
				if ( '' !== $condition ) {
					$rules_str = self::merge_media_rules( self::$visibility_rules[ $id ], $pretty );
					if ( '' !== $rules_str ) {
						$chunks[] = $pretty
							? "@media {$condition} {\n{$rules_str}\n}"
							: "@media {$condition}{{$rules_str}}";
					}
				}
			}

			$min_count = count( $all_min );
			for ( $i = 0; $i < $min_count; $i++ ) {
				$bp = $all_min[ $i ];
				$id = sanitize_key( $bp['id'] );
				if ( empty( self::$visibility_rules[ $id ] ) ) {
					continue;
				}
				$w = $bp['_sort_w'];
				if ( $i + 1 < $min_count && $all_min[ $i + 1 ]['_sort_w'] > $w ) {
					$next_max  = $all_min[ $i + 1 ]['_sort_w'] - 1;
					$condition = '(min-width: ' . $w . 'px) and (max-width: ' . $next_max . 'px)';
				} else {
					$condition = '(min-width: ' . $w . 'px)';
				}
				$rules_str = self::merge_media_rules( self::$visibility_rules[ $id ], $pretty );
				if ( '' !== $rules_str ) {
					$chunks[] = $pretty
						? "@media {$condition} {\n{$rules_str}\n}"
						: "@media {$condition}{{$rules_str}}";
				}
			}

			$max_count = count( $all_max );
			for ( $i = 0; $i < $max_count; $i++ ) {
				$bp = $all_max[ $i ];
				$id = sanitize_key( $bp['id'] );
				if ( empty( self::$visibility_rules[ $id ] ) ) {
					continue;
				}
				$w = $bp['_sort_w'];
				if ( $i + 1 < $max_count && $all_max[ $i + 1 ]['_sort_w'] < $w ) {
					$next_min  = $all_max[ $i + 1 ]['_sort_w'] + 1;
					$condition = '(min-width: ' . $next_min . 'px) and (max-width: ' . $w . 'px)';
				} else {
					$condition = '(max-width: ' . $w . 'px)';
				}
				$rules_str = self::merge_media_rules( self::$visibility_rules[ $id ], $pretty );
				if ( '' !== $rules_str ) {
					$chunks[] = $pretty
						? "@media {$condition} {\n{$rules_str}\n}"
						: "@media {$condition}{{$rules_str}}";
				}
			}
		}

		$css = implode( $pretty ? "\n" : '', $chunks );

		// Reset collected rules so late-rendered blocks are emitted without duplicating already-printed rules.
		self::$css_rules        = array(
			'all'     => array(),
			'desktop' => array(),
			'tablet'  => array(),
			'mobile'  => array(),
		);
		self::$visibility_rules = array();

		return $css;
	}

	/**
	 * Normalize and strictly validate a CSS length value.
	 *
	 * Attribute data is user-controlled (any user who can edit posts can store block attributes),
	 * so the value is validated against an allow-list instead of being merely "sanitized".
	 * Anything that is not a plain length, keyword, preset variable or math function is dropped,
	 * which prevents breaking out of the declaration (`;`, `{`, `}`) and injecting extra CSS rules.
	 *
	 * Bare numbers (e.g., 80 or '80') receive the 'px' unit.
	 *
	 * @param mixed $val Raw input value.
	 * @return string Safe CSS value or an empty string when the value is invalid.
	 */
	public static function normalize_css_value( $val ) {
		if ( null === $val || is_bool( $val ) || is_array( $val ) || is_object( $val ) ) {
			return '';
		}
		$val = trim( (string) $val );
		if ( '' === $val ) {
			return '';
		}

		// Transform WordPress internal preset format: var:preset|spacing|40 -> var(--wp--preset--spacing--40).
		if ( false !== strpos( $val, 'var:preset|' ) ) {
			$val = preg_replace( '/var:preset\|([a-zA-Z0-9_\-]+)\|([a-zA-Z0-9_\-]+)/', 'var(--wp--preset--$1--$2)', $val );
		}

		// Pure number or decimal without unit (e.g. '80', '0', '-25', 80) gets 'px'.
		if ( is_numeric( $val ) ) {
			return $val . 'px';
		}

		// Plain length with an optional unit (e.g. 2rem, -1.5em, 12.5%, 10vw).
		$units = 'px|em|rem|%|vw|vh|vmin|vmax|svw|svh|lvw|lvh|dvw|dvh|ch|ex|cm|mm|in|pt|pc';
		if ( preg_match( '/^[+-]?(?:\d+|\d*\.\d+)(?:' . $units . ')?$/i', $val ) ) {
			return $val;
		}

		// CSS keywords (valid for margin/spacing reset).
		$lower = strtolower( $val );
		if ( in_array( $lower, array( 'auto', 'revert', 'unset' ), true ) ) {
			return $lower;
		}

		// CSS custom property reference (e.g. theme.json preset variables).
		if ( preg_match( '/^var\(\s*--[a-zA-Z0-9_\-]+\s*\)$/', $val ) ) {
			return $val;
		}

		// Math functions with a restricted character set (no ; : { } @ quotes or backslashes) and balanced parentheses.
		if (
			preg_match( '/^(?:calc|min|max|clamp)\([0-9a-zA-Z%+\-*\/.,\s()_]+\)$/i', $val ) &&
			substr_count( $val, '(' ) === substr_count( $val, ')' )
		) {
			return $val;
		}

		return '';
	}
}

// Global alias for compatibility.
class_alias( '\ScreenCraft\Block_Render', 'ScreenCraft_Block_Render' );
