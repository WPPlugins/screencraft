<?php
/**
 * Main Plugin Controller.
 *
 * @package ScreenCraft
 */

namespace ScreenCraft;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class Plugin
 */
class Plugin {

	/**
	 * Singleton instance.
	 *
	 * @var Plugin|null
	 */
	private static $instance = null;

	/**
	 * Get singleton instance.
	 *
	 * @return Plugin
	 */
	public static function get_instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Constructor.
	 */
	private function __construct() {
		$this->init_components();
		$this->register_hooks();
	}

	/**
	 * Initialize core components.
	 */
	private function init_components() {
		Settings::get_instance();
		Block_Render::get_instance();

		// Initialize Pro module if available and licensed.
		if ( function_exists( __NAMESPACE__ . '\screencraft_load_pro' ) ) {
			screencraft_load_pro();
		}
	}

	/**
	 * Register actions and filters.
	 */
	private function register_hooks() {
		add_action( 'init', array( $this, 'maybe_load_pro' ), 1 );
		add_filter( 'register_block_type_args', array( $this, 'register_block_responsive_attribute' ), 99, 2 );
		add_action( 'enqueue_block_editor_assets', array( $this, 'enqueue_editor_assets' ) );
		add_filter( 'plugin_action_links_' . SCREENCRAFT_PLUGIN_BASENAME, array( $this, 'add_plugin_action_links' ) );
	}

	/**
	 * Register the `scResponsive` attribute server-side for all allowed block types.
	 *
	 * Uses high priority (99) so late-registered blocks (such as acf/* and dynamic blocks)
	 * accept `scResponsive` in REST `/wp/v2/block-renderer/` requests without 400 errors.
	 *
	 * @param array  $args       Block type registration arguments.
	 * @param string $block_type Block type name.
	 * @return array
	 */
	public function register_block_responsive_attribute( $args, $block_type ) {
		$excluded = array( 'core/list-item', 'core/freeform', 'core/shortcode' );
		if ( in_array( $block_type, $excluded, true ) ) {
			return $args;
		}

		if ( ! isset( $args['attributes'] ) || ! is_array( $args['attributes'] ) ) {
			$args['attributes'] = array();
		}

		if ( ! isset( $args['attributes']['scResponsive'] ) ) {
			$args['attributes']['scResponsive'] = array(
				'type'    => 'object',
				'default' => array(),
			);
		}

		return $args;
	}

	/**
	 * Ensure Pro is loaded if enabled after plugins_loaded (e.g. bottom of wp-config.php).
	 */
	public function maybe_load_pro() {
		if ( function_exists( __NAMESPACE__ . '\screencraft_load_pro' ) ) {
			screencraft_load_pro();
		}
	}

	/**
	 * Add Settings and Upgrade to Pro links on the WordPress Plugins page.
	 *
	 * @param string[] $links Existing action links.
	 * @return string[]
	 */
	public function add_plugin_action_links( $links ) {
		$settings_url = admin_url( 'admin.php?page=screencraft' );
		$custom_links = array(
			'settings' => '<a href="' . esc_url( $settings_url ) . '">' . esc_html__( 'Settings', 'screencraft' ) . '</a>',
		);

		if ( ! screencraft_is_pro() ) {
			$upgrade_url             = function_exists( 'screencraft_fs' ) && screencraft_fs() ? screencraft_fs()->get_upgrade_url() : admin_url( 'admin.php?page=screencraft-pricing' );
			$custom_links['upgrade'] = '<a href="' . esc_url( $upgrade_url ) . '" style="color: #3858e9; font-weight: 600;">' . esc_html__( 'Upgrade to Pro', 'screencraft' ) . '</a>';
		}

		return array_merge( $custom_links, $links );
	}

	/**
	 * Enqueue assets for Gutenberg block editor.
	 */
	public function enqueue_editor_assets() {
		$asset_file_path = SCREENCRAFT_PATH . 'build/index.asset.php';
		$asset_data      = file_exists( $asset_file_path )
			? require $asset_file_path
			: array(
				'dependencies' => array( 'wp-blocks', 'wp-element', 'wp-editor', 'wp-components', 'wp-i18n', 'wp-hooks', 'wp-compose', 'wp-data' ),
				'version'      => SCREENCRAFT_VERSION,
			);

		$settings = Settings::get_settings();

		// Editor JavaScript.
		if ( file_exists( SCREENCRAFT_PATH . 'build/index.js' ) ) {
			wp_enqueue_script(
				'screencraft-editor',
				SCREENCRAFT_URL . 'build/index.js',
				$asset_data['dependencies'],
				$asset_data['version'],
				true
			);

			$tablet_max  = absint( $settings['tablet_breakpoint'] );
			$mobile_max  = absint( $settings['mobile_breakpoint'] );
			$breakpoints = Settings::get_breakpoints();

			$show_upgrade_banner = ! screencraft_is_pro();
			$is_admin            = current_user_can( 'manage_options' );
			$can_edit_responsive = has_filter( 'screencraft_pro_can_edit_responsive' )
				? (bool) apply_filters( 'screencraft_pro_can_edit_responsive', $is_admin )
				: true;

			// Localize configuration data for React.
			wp_localize_script(
				'screencraft-editor',
				'screencraftData',
				array(
					'showUpgradeBanner'     => $show_upgrade_banner,
					'isAdmin'               => $is_admin,
					'canEditResponsive'     => $can_edit_responsive,
					'settings'              => $settings,
					'breakpoints' => $breakpoints,
					'thresholds'         => array(
						'tablet' => $tablet_max,
						'mobile' => $mobile_max,
					),
					'disableCoreSpacing'    => ! empty( $settings['disable_core_spacing'] ),
					'disableCoreVisibility' => ! empty( $settings['disable_core_visibility'] ),
					'upgradeUrl'            => function_exists( 'screencraft_fs' ) && screencraft_fs() ? screencraft_fs()->get_upgrade_url() : admin_url( 'admin.php?page=screencraft-pricing' ),
					'currentUser' => array(
						'canManage' => current_user_can( 'manage_options' ),
					),
				)
			);
		}

		// Editor CSS.
		if ( file_exists( SCREENCRAFT_PATH . 'build/index.css' ) ) {
			wp_enqueue_style(
				'screencraft-editor-style',
				SCREENCRAFT_URL . 'build/index.css',
				array( 'wp-components' ),
				$asset_data['version']
			);
		}
	}
}
