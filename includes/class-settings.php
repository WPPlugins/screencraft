<?php
/**
 * Settings controller.
 *
 * @package ScreenCraft
 */

namespace ScreenCraft;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class Settings
 */
class Settings {

	/**
	 * Option group & name.
	 */
	const OPTION_NAME = 'screencraft_settings';

	/**
	 * Instance.
	 *
	 * @var Settings|null
	 */
	private static $instance = null;

	/**
	 * Per-request memoized breakpoints cache, keyed by filter signature.
	 *
	 * @var array<string, array[]>|null
	 */
	private static $breakpoints_cache = null;

	/**
	 * Get singleton instance.
	 *
	 * @return Settings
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
		add_action( 'admin_menu', array( $this, 'register_admin_menu' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_admin_assets' ) );
		add_action( 'admin_init', array( $this, 'handle_reset_settings' ) );
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_notices', array( $this, 'render_reset_notice' ) );
		add_filter( 'removable_query_args', array( $this, 'filter_removable_query_args' ) );
		add_action( 'added_option', array( __CLASS__, 'flush_breakpoints_cache' ) );
		add_action( 'updated_option', array( __CLASS__, 'flush_breakpoints_cache' ) );
		add_action( 'deleted_option', array( __CLASS__, 'flush_breakpoints_cache' ) );
	}

	/**
	 * Flush per-request breakpoints cache when relevant options change.
	 *
	 * @param string $option Option name.
	 */
	public static function flush_breakpoints_cache( $option ) {
		if ( self::OPTION_NAME === $option || 'screencraft_custom_breakpoints' === $option ) {
			self::$breakpoints_cache = null;
		}
	}

	/**
	 * Tell WordPress Core to strip one-time ScreenCraft status query args from the URL bar.
	 *
	 * @param string[] $args Removable query args.
	 * @return string[]
	 */
	public function filter_removable_query_args( $args ) {
		$args[] = 'screencraft-reset';
		$args[] = 'screencraft-bp-saved';
		return $args;
	}

	/**
	 * Register top-level admin menu and Settings submenu page.
	 */
	public function register_admin_menu() {
		// Use WP admin default icon gray (#a7aaad) with pure filled path so there is no black flash before svgPainter runs.
		$mono_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20" height="20"><path fill="#a7aaad" d="M2.9 6.9A.9.9 0 0 1 2 6V3.5C2 2.67 2.67 2 3.5 2H6a.9.9 0 0 1 0 1.8H3.8V6a.9.9 0 0 1-.9.9ZM17.1 6.9A.9.9 0 0 1 16.2 6V3.8H14a.9.9 0 0 1 0-1.8h2.5c.83 0 1.5.67 1.5 1.5V6a.9.9 0 0 1-.9.9ZM16.5 18H14a.9.9 0 0 1 0-1.8h2.2V14a.9.9 0 0 1 1.8 0v2.5c0 .83-.67 1.5-1.5 1.5ZM6 18H3.5C2.67 18 2 17.33 2 16.5V14a.9.9 0 0 1 1.8 0v2.2H6a.9.9 0 0 1 0 1.8ZM7.6 13.6H5.3a.85.85 0 0 1 0-1.7h2.3c.6 0 .9-.3.9-.7 0-.45-.3-.7-.9-.85l-1.3-.25c-1.1-.2-1.75-.9-1.75-1.9 0-1.15.85-1.95 2.05-1.95h2.25a.85.85 0 0 1 0 1.7H6.6c-.45 0-.75.2-.75.55 0 .35.25.55.8.65l1.3.25c1.15.2 1.85.9 1.85 1.95 0 1.2-.9 2.1-2.2 2.1ZM13.1 13.6c-1.75 0-2.95-1.3-2.95-3.6s1.2-3.6 2.95-3.6c.85 0 1.6.3 2.15.85a.85.85 0 0 1-1.2 1.2c-.25-.25-.55-.35-.95-.35-.8 0-1.25.65-1.25 1.9s.45 1.9 1.25 1.9c.4 0 .7-.1.95-.35a.85.85 0 0 1 1.2 1.2c-.55.55-1.3.85-2.15.85Z"/></svg>';
		// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- Required by WordPress add_menu_page() for SVG data URI icons.
		$icon_url = 'data:image/svg+xml;base64,' . base64_encode( $mono_svg );

		add_menu_page(
			__( 'ScreenCraft Responsive Controls', 'screencraft' ),
			__( 'ScreenCraft', 'screencraft' ),
			'manage_options',
			'screencraft',
			array( $this, 'render_settings_page' ),
			$icon_url,
			59
		);

		add_submenu_page(
			'screencraft',
			__( 'ScreenCraft Responsive Controls', 'screencraft' ),
			__( 'Settings', 'screencraft' ),
			'manage_options',
			'screencraft',
			array( $this, 'render_settings_page' )
		);
	}

	/**
	 * Enqueue admin styles only on the ScreenCraft settings page.
	 *
	 * @param string $hook_suffix Current admin page hook suffix.
	 */
	public function enqueue_admin_assets( $hook_suffix ) {
		if ( 'toplevel_page_screencraft' !== $hook_suffix ) {
			return;
		}

		$admin_css = '
			.screencraft-pro-inline-badge {
				display: inline-block;
				background: #3858e9;
				color: #ffffff;
				font-size: 10px;
				font-weight: 600;
				padding: 1px 6px;
				border-radius: 3px;
				vertical-align: middle;
				letter-spacing: 0.4px;
			}
			.screencraft-pro-promo-box {
				background: #ffffff;
				border: 1px solid #dcdcde;
				border-left: 4px solid #3858e9;
				padding: 14px 16px;
				border-radius: 2px;
				max-width: 680px;
			}
		';

		wp_register_style( 'screencraft-admin', false, array(), SCREENCRAFT_VERSION );
		wp_enqueue_style( 'screencraft-admin' );
		wp_add_inline_style( 'screencraft-admin', wp_strip_all_tags( $admin_css ) );
	}

	/**
	 * Register plugin settings and fields.
	 */
	public function register_settings() {
		register_setting(
			self::OPTION_NAME,
			self::OPTION_NAME,
			array(
				'type'              => 'object',
				'sanitize_callback' => array( $this, 'sanitize_settings' ),
				'default'           => self::get_default_settings(),
			)
		);

		add_settings_section(
			'screencraft_breakpoints_section',
			__( 'Breakpoint Settings', 'screencraft' ),
			array( $this, 'render_breakpoints_section_info' ),
			'screencraft'
		);

		add_settings_field(
			'tablet_breakpoint',
			__( 'Tablet Breakpoint (max-width)', 'screencraft' ),
			array( $this, 'render_tablet_breakpoint_field' ),
			'screencraft',
			'screencraft_breakpoints_section'
		);

		add_settings_field(
			'mobile_breakpoint',
			__( 'Mobile Breakpoint (max-width)', 'screencraft' ),
			array( $this, 'render_mobile_breakpoint_field' ),
			'screencraft',
			'screencraft_breakpoints_section'
		);

		add_settings_section(
			'screencraft_advanced_section',
			__( 'Conflict Resolution & Advanced Options', 'screencraft' ),
			array( $this, 'render_advanced_section_info' ),
			'screencraft'
		);

		add_settings_field(
			'disable_core_spacing',
			__( 'Disable native Core Padding & Margin controls', 'screencraft' ),
			array( $this, 'render_disable_core_spacing_field' ),
			'screencraft',
			'screencraft_advanced_section'
		);

		add_settings_field(
			'disable_core_visibility',
			__( 'Disable native WordPress Block Visibility controls', 'screencraft' ),
			array( $this, 'render_disable_core_visibility_field' ),
			'screencraft',
			'screencraft_advanced_section'
		);
	}

	/**
	 * Default plugin settings.
	 *
	 * @return array
	 */
	public static function get_default_settings() {
		return array(
			'tablet_breakpoint'       => 1024,
			'mobile_breakpoint'       => 768,
			'render_mode'             => 'inline', // 'inline' or 'classes'
			'disable_core_spacing'    => false,
			'disable_core_visibility' => false,
		);
	}

	/**
	 * Get current settings.
	 *
	 * @return array
	 */
	public static function get_settings() {
		return wp_parse_args( get_option( self::OPTION_NAME, array() ), self::get_default_settings() );
	}

	/**
	 * Get default core breakpoints.
	 *
	 * @return array[]
	 */
	public static function get_default_breakpoints() {
		$settings   = self::get_settings();
		$tablet_max = absint( $settings['tablet_breakpoint'] );
		$mobile_max = absint( $settings['mobile_breakpoint'] );

		return array(
			array(
				'id'     => 'desktop',
				'label'  => __( 'Desktop', 'screencraft' ),
				'type'   => 'min',
				'width'  => $tablet_max + 1,
				'min'    => $tablet_max + 1,
				'max'    => null,
				'icon'   => 'desktop',
				'isCore' => true,
			),
			array(
				'id'     => 'tablet',
				'label'  => __( 'Tablet', 'screencraft' ),
				'type'   => 'max',
				'width'  => $tablet_max,
				'min'    => 0,
				'max'    => $tablet_max,
				'icon'   => 'tablet',
				'isCore' => true,
			),
			array(
				'id'     => 'mobile',
				'label'  => __( 'Mobile', 'screencraft' ),
				'type'   => 'max',
				'width'  => $mobile_max,
				'min'    => 0,
				'max'    => $mobile_max,
				'icon'   => 'smartphone',
				'isCore' => true,
			),
		);
	}

	/**
	 * Get active breakpoints (Core + any Pro custom breakpoints via `screencraft_breakpoints` filter).
	 *
	 * @return array[]
	 */
	public static function get_breakpoints() {
		$filter_key = has_filter( 'screencraft_breakpoints' ) ? 'filtered' : 'core';
		if ( is_array( self::$breakpoints_cache ) && isset( self::$breakpoints_cache[ $filter_key ] ) ) {
			return self::$breakpoints_cache[ $filter_key ];
		}

		$settings = self::get_settings();
		$defaults = self::get_default_breakpoints();

		/**
		 * Filter the registered ScreenCraft responsive breakpoints.
		 *
		 * @param array[] $defaults Default core breakpoints.
		 * @param array   $settings Current plugin settings.
		 */
		$breakpoints = apply_filters( 'screencraft_breakpoints', $defaults, $settings );
		$resolved    = is_array( $breakpoints ) && ! empty( $breakpoints ) ? array_values( $breakpoints ) : $defaults;

		if ( ! is_array( self::$breakpoints_cache ) ) {
			self::$breakpoints_cache = array();
		}
		self::$breakpoints_cache[ $filter_key ] = $resolved;

		return $resolved;
	}

	/**
	 * Whether Pro breakpoint editing is unlocked.
	 *
	 * @return bool
	 */
	public static function is_pro_breakpoints_unlocked() {
		return (bool) apply_filters( 'screencraft_pro_breakpoints_unlocked', false );
	}

	/**
	 * Sanitize submitted settings.
	 *
	 * @param array $input Raw input.
	 * @return array Sanitized settings.
	 */
	public function sanitize_settings( $input ) {
		$sanitized = self::get_default_settings();

		$sanitized['disable_core_spacing']    = ! empty( $input['disable_core_spacing'] );
		$sanitized['disable_core_visibility'] = ! empty( $input['disable_core_visibility'] );

		if ( isset( $input['tablet_breakpoint'] ) ) {
			$sanitized['tablet_breakpoint'] = absint( $input['tablet_breakpoint'] );
			if ( $sanitized['tablet_breakpoint'] < 320 ) {
				$sanitized['tablet_breakpoint'] = 1024;
			}
		}

		if ( isset( $input['mobile_breakpoint'] ) ) {
			$sanitized['mobile_breakpoint'] = absint( $input['mobile_breakpoint'] );
			if ( $sanitized['mobile_breakpoint'] < 240 ) {
				$sanitized['mobile_breakpoint'] = 768;
			}
		}

		// Tablet range must stay above the mobile range, otherwise the tablet media query becomes empty.
		if ( $sanitized['mobile_breakpoint'] >= $sanitized['tablet_breakpoint'] ) {
			$defaults                       = self::get_default_settings();
			$sanitized['tablet_breakpoint'] = $defaults['tablet_breakpoint'];
			$sanitized['mobile_breakpoint'] = $defaults['mobile_breakpoint'];
		}

		return $sanitized;
	}

	/**
	 * Section description: Breakpoints.
	 */
	public function render_breakpoints_section_info() {
		echo '<p>' . esc_html__( 'Configure responsive breakpoints used by ScreenCraft in the Gutenberg editor and frontend styles.', 'screencraft' ) . '</p>';
	}

	/**
	 * Section description: Advanced Options.
	 */
	public function render_advanced_section_info() {
		echo '<p>' . esc_html__( 'Manage conflict resolution and editor behavior.', 'screencraft' ) . '</p>';
	}

	/**
	 * Field: Disable native Core spacing.
	 */
	public function render_disable_core_spacing_field() {
		$options = self::get_settings();
		$checked = ! empty( $options['disable_core_spacing'] );
		?>
		<label for="disable_core_spacing">
			<input type="checkbox" id="disable_core_spacing" name="<?php echo esc_attr( self::OPTION_NAME ); ?>[disable_core_spacing]" value="1" <?php checked( $checked, true ); ?> />
			<?php esc_html_e( 'Hide native WordPress Core Dimensions (Padding & Margin) panel in the block editor so users rely exclusively on ScreenCraft.', 'screencraft' ); ?>
		</label>
		<?php
	}

	/**
	 * Field: Disable native Core Block Visibility (WP 7.0+).
	 */
	public function render_disable_core_visibility_field() {
		$options = self::get_settings();
		$checked = ! empty( $options['disable_core_visibility'] );
		?>
		<label for="disable_core_visibility">
			<input type="checkbox" id="disable_core_visibility" name="<?php echo esc_attr( self::OPTION_NAME ); ?>[disable_core_visibility]" value="1" <?php checked( $checked, true ); ?> />
			<?php esc_html_e( 'Hide native WordPress Block Visibility controls (WP 7.0+) in the block editor so users rely exclusively on ScreenCraft breakpoints.', 'screencraft' ); ?>
		</label>
		<?php
	}

	/**
	 * Field: Tablet breakpoint.
	 */
	public function render_tablet_breakpoint_field() {
		$options = self::get_settings();
		$val     = absint( $options['tablet_breakpoint'] );
		printf(
			'<input type="number" id="tablet_breakpoint" name="%1$s[tablet_breakpoint]" value="%2$d" class="small-text" /> px',
			esc_attr( self::OPTION_NAME ),
			esc_attr( $val )
		);
	}

	/**
	 * Field: Mobile breakpoint.
	 */
	public function render_mobile_breakpoint_field() {
		$options = self::get_settings();
		$val     = absint( $options['mobile_breakpoint'] );
		printf(
			'<input type="number" id="mobile_breakpoint" name="%1$s[mobile_breakpoint]" value="%2$d" class="small-text" /> px',
			esc_attr( self::OPTION_NAME ),
			esc_attr( $val )
		);
	}

	/**
	 * Handle "Reset to Defaults" action securely.
	 */
	public function handle_reset_settings() {
		if ( empty( $_POST['screencraft_reset_defaults'] ) ) {
			return;
		}

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to reset ScreenCraft settings.', 'screencraft' ) );
		}

		$nonce = isset( $_POST['screencraft_reset_nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['screencraft_reset_nonce'] ) ) : '';
		if ( ! wp_verify_nonce( $nonce, 'screencraft_reset_settings_action' ) ) {
			wp_die( esc_html__( 'Security check failed. Please try again.', 'screencraft' ) );
		}

		// Reset ONLY core settings & default breakpoints; preserve Pro custom breakpoints untouched.
		delete_option( self::OPTION_NAME );
		set_transient( 'screencraft_reset_notice_' . get_current_user_id(), 1, 30 );

		wp_safe_redirect(
			add_query_arg(
				array(
					'page'              => 'screencraft',
					'screencraft-reset' => '1',
				),
				admin_url( 'admin.php' )
			)
		);
		exit;
	}

	/**
	 * Display one-time admin notice after settings reset.
	 */
	public function render_reset_notice() {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || 'toplevel_page_screencraft' !== $screen->id ) {
			return;
		}

		$transient_key = 'screencraft_reset_notice_' . get_current_user_id();
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Paired with one-time user transient.
		if ( isset( $_GET['screencraft-reset'] ) && '1' === sanitize_key( wp_unslash( $_GET['screencraft-reset'] ) ) && get_transient( $transient_key ) ) {
			delete_transient( $transient_key );
			?>
			<div class="notice notice-success is-dismissible">
				<p><?php esc_html_e( 'Settings reset to defaults.', 'screencraft' ); ?></p>
			</div>
			<?php
		}
	}

	/**
	 * Render settings page.
	 */
	public function render_settings_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$is_pro      = self::is_pro_breakpoints_unlocked();
		$confirm_msg = __( 'Reset default Tablet/Mobile breakpoints and plugin toggles to their original values? Your custom breakpoints will be preserved.', 'screencraft' );
		?>
		<div class="wrap">
			<h1 style="display: flex; align-items: center; gap: 10px;">
				<img src="<?php echo esc_url( SCREENCRAFT_URL . 'assets/images/logo.svg' ); ?>" alt="" width="32" height="32" style="display: block;" />
				<span><?php echo esc_html( get_admin_page_title() ); ?></span>
			</h1>
			<div class="sc-settings-layout" style="<?php echo esc_attr( $is_pro ? '' : 'display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start;max-width:1200px;margin-top:16px;' ); ?>">
				<div class="sc-settings-main" style="<?php echo esc_attr( $is_pro ? '' : 'flex:1 1 560px;min-width:0;' ); ?>">
					<form action="options.php" method="post">
						<?php
						settings_fields( self::OPTION_NAME );
						do_settings_sections( 'screencraft' );
						?>
						<p class="submit" style="display: flex; align-items: center; gap: 8px;">
							<?php submit_button( __( 'Save Changes', 'screencraft' ), 'primary', 'submit', false ); ?>
							<button
								type="submit"
								form="screencraft-reset-defaults-form"
								name="screencraft_reset_defaults"
								value="1"
								class="button button-secondary"
								onclick="return confirm('<?php echo esc_js( $confirm_msg ); ?>');"
							>
								<?php esc_html_e( 'Reset to Defaults', 'screencraft' ); ?>
							</button>
						</p>
					</form>
					<form id="screencraft-reset-defaults-form" method="post" action="<?php echo esc_url( admin_url( 'admin.php?page=screencraft' ) ); ?>" style="display: none;">
						<?php wp_nonce_field( 'screencraft_reset_settings_action', 'screencraft_reset_nonce' ); ?>
					</form>

					<hr style="margin: 28px 0;" />
					<?php
					$breakpoints = self::get_breakpoints();

					/**
					 * Allow Pro to render the interactive Breakpoint Manager UI.
					 *
					 * @param array[] $breakpoints Currently active breakpoints.
					 */
					do_action( 'screencraft_settings_breakpoints_ui', $breakpoints );

					if ( ! apply_filters( 'screencraft_has_pro_breakpoints_ui', false ) ) {
						$this->render_free_breakpoints_table( $breakpoints );
					}

					/**
					 * Allow Pro to render the Client Role Lock permissions UI.
					 */
					do_action( 'screencraft_settings_role_lock_ui' );

					if ( ! apply_filters( 'screencraft_has_pro_role_lock_ui', false ) ) {
						$this->render_free_role_lock_preview();
					}
					?>
				</div>

				<?php if ( ! $is_pro ) : ?>
					<aside class="sc-settings-sidebar" style="width:320px;flex-shrink:0;position:sticky;top:42px;align-self:flex-start;">
						<?php $this->render_pro_upgrade_card(); ?>
					</aside>
				<?php endif; ?>
			</div>
		</div>
		<?php
	}

	/**
	 * Render read-only Free Breakpoints overview table.
	 *
	 * @param array[] $breakpoints Active breakpoints.
	 */
	private function render_free_breakpoints_table( $breakpoints ) {
		?>
		<h2><?php esc_html_e( 'Active Breakpoints', 'screencraft' ); ?></h2>
		<table class="widefat striped" style="max-width: 100%;">
			<thead>
				<tr>
					<th><?php esc_html_e( 'Device', 'screencraft' ); ?></th>
					<th><?php esc_html_e( 'ID', 'screencraft' ); ?></th>
					<th><?php esc_html_e( 'Media Query', 'screencraft' ); ?></th>
				</tr>
			</thead>
			<tbody>
				<?php foreach ( $breakpoints as $bp ) : ?>
					<tr>
						<td><strong><?php echo esc_html( $bp['label'] ); ?></strong></td>
						<td><code><?php echo esc_html( $bp['id'] ); ?></code></td>
						<td>
							<?php
							if ( ! empty( $bp['min'] ) && ! empty( $bp['max'] ) ) {
								echo '<code>@media (min-width: ' . absint( $bp['min'] ) . 'px) and (max-width: ' . absint( $bp['max'] ) . 'px)</code>';
							} elseif ( ! empty( $bp['max'] ) ) {
								echo '<code>@media (max-width: ' . absint( $bp['max'] ) . 'px)</code>';
							} elseif ( ! empty( $bp['min'] ) ) {
								echo '<code>@media (min-width: ' . absint( $bp['min'] ) . 'px)</code>';
							}
							?>
						</td>
					</tr>
				<?php endforeach; ?>
			</tbody>
		</table>

		<?php
		$upgrade_url = function_exists( 'screencraft_fs' ) && screencraft_fs() ? screencraft_fs()->get_upgrade_url() : admin_url( 'admin.php?page=screencraft-pricing' );
		?>
		<h3 style="margin-top: 20px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
			<span><?php esc_html_e( 'Unlimited Custom Breakpoints', 'screencraft' ); ?></span>
			<span class="screencraft-pro-inline-badge">PRO</span>
		</h3>
		<div class="screencraft-pro-promo-box">
			<p class="description" style="margin: 0 0 8px;">
				<?php esc_html_e( 'Add unlimited custom min-width and max-width breakpoints (e.g. Small Mobile, Wide Desktop, or custom tablet ranges) with ScreenCraft Pro.', 'screencraft' ); ?>
			</p>
			<a href="<?php echo esc_url( $upgrade_url ); ?>" style="font-size: 13px; font-weight: 600; text-decoration: none;">
				<?php esc_html_e( 'Unlock Custom Breakpoints in Pro →', 'screencraft' ); ?>
			</a>
		</div>
		<?php
	}

	/**
	 * Render informational Client Role Lock promo in Free settings UI (no locked controls).
	 */
	private function render_free_role_lock_preview() {
		$upgrade_url = function_exists( 'screencraft_fs' ) && screencraft_fs() ? screencraft_fs()->get_upgrade_url() : admin_url( 'admin.php?page=screencraft-pricing' );
		?>
		<hr style="margin: 28px 0;" />
		<h2 style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
			<span><?php esc_html_e( 'Client Role Lock', 'screencraft' ); ?></span>
			<span class="screencraft-pro-inline-badge">PRO</span>
		</h2>
		<div class="screencraft-pro-promo-box">
			<p class="description" style="margin: 0 0 8px;">
				<?php esc_html_e( 'Restrict non-administrator user roles from modifying responsive layouts globally or lock individual blocks in ScreenCraft Pro.', 'screencraft' ); ?>
			</p>
			<a href="<?php echo esc_url( $upgrade_url ); ?>" style="font-size: 13px; font-weight: 600; text-decoration: none;">
				<?php esc_html_e( 'Unlock Client Role Lock in Pro →', 'screencraft' ); ?>
			</a>
		</div>
		<?php
	}

	/**
	 * Render sticky Pro upgrade card in the right sidebar column.
	 */
	private function render_pro_upgrade_card() {
		$upgrade_url = function_exists( 'screencraft_fs' ) && screencraft_fs() ? screencraft_fs()->get_upgrade_url() : admin_url( 'admin.php?page=screencraft-pricing' );
		?>
		<div class="sc-settings-pro-card" style="background:#ffffff;border:1px solid #dcdcde;border-left:4px solid #3858e9;box-shadow:0 1px 3px rgba(0,0,0,0.06);padding:20px 22px;border-radius:2px;box-sizing:border-box;">
			<h3 style="margin-top:0;margin-bottom:6px;font-size:15px;line-height:1.4;color:#1e1e1e;">
				<?php esc_html_e( 'Upgrade to ScreenCraft Pro', 'screencraft' ); ?>
			</h3>
			<p style="margin-top:0;margin-bottom:14px;color:#3c434a;font-size:13px;line-height:1.45;">
				<?php esc_html_e( 'Unlock total responsive control across every device.', 'screencraft' ); ?>
			</p>
			<ul style="margin:0 0 16px;padding:0;list-style:none;color:#1e1e1e;font-size:12.5px;line-height:1.5;">
				<li style="margin-bottom:7px;display:flex;align-items:flex-start;gap:7px;">
					<span style="color:#3858e9;font-weight:700;flex-shrink:0;" aria-hidden="true">&#10003;</span>
					<span><strong><?php esc_html_e( 'Unlimited Custom Breakpoints', 'screencraft' ); ?></strong> <span style="color:#646970;"><?php esc_html_e( '(1440px, 480px & more)', 'screencraft' ); ?></span></span>
				</li>
				<li style="margin-bottom:7px;display:flex;align-items:flex-start;gap:7px;">
					<span style="color:#3858e9;font-weight:700;flex-shrink:0;" aria-hidden="true">&#10003;</span>
					<span><strong><?php esc_html_e( 'Flex & Grid Layout', 'screencraft' ); ?></strong> <span style="color:#646970;"><?php esc_html_e( '(Column-reverse, gap & order)', 'screencraft' ); ?></span></span>
				</li>
				<li style="margin-bottom:7px;display:flex;align-items:flex-start;gap:7px;">
					<span style="color:#3858e9;font-weight:700;flex-shrink:0;" aria-hidden="true">&#10003;</span>
					<span><strong><?php esc_html_e( 'Responsive Typography', 'screencraft' ); ?></strong> <span style="color:#646970;"><?php esc_html_e( '(Font size, weight, line height, spacing & color)', 'screencraft' ); ?></span></span>
				</li>
				<li style="margin-bottom:7px;display:flex;align-items:flex-start;gap:7px;">
					<span style="color:#3858e9;font-weight:700;flex-shrink:0;" aria-hidden="true">&#10003;</span>
					<span><strong><?php esc_html_e( 'Responsive Backgrounds', 'screencraft' ); ?></strong> <span style="color:#646970;"><?php esc_html_e( '(Per-device images, colors, size & position)', 'screencraft' ); ?></span></span>
				</li>
				<li style="margin-bottom:0;display:flex;align-items:flex-start;gap:7px;">
					<span style="color:#3858e9;font-weight:700;flex-shrink:0;" aria-hidden="true">&#10003;</span>
					<span><strong><?php esc_html_e( 'Client Role Lock', 'screencraft' ); ?></strong> <span style="color:#646970;"><?php esc_html_e( '(Prevent accidental client edits)', 'screencraft' ); ?></span></span>
				</li>
			</ul>
			<a href="<?php echo esc_url( $upgrade_url ); ?>" class="button button-primary" style="width:100%;text-align:center;">
				<?php esc_html_e( 'Get ScreenCraft Pro →', 'screencraft' ); ?>
			</a>
			<p style="margin:8px 0 0;text-align:center;font-size:11px;line-height:1.4;color:#646970;">
				<?php esc_html_e( 'Instant license activation • 30-day money-back guarantee', 'screencraft' ); ?>
			</p>
		</div>
		<?php
	}
}
