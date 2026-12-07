<?php

/**
 * Plugin Name:       ScreenCraft
 * Description:       Professional responsive controls, custom breakpoints, and layout tools for WordPress Gutenberg blocks.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      7.4
 * Author:            igi66
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       screencraft
 *
 */
if ( !defined( 'ABSPATH' ) ) {
    exit;
}
// Plugin Constants.
define( 'SCREENCRAFT_VERSION', '1.0.0' );
define( 'SCREENCRAFT_PLUGIN_FILE', __FILE__ );
define( 'SCREENCRAFT_PATH', plugin_dir_path( __FILE__ ) );
define( 'SCREENCRAFT_URL', plugin_dir_url( __FILE__ ) );
define( 'SCREENCRAFT_PLUGIN_DIR', SCREENCRAFT_PATH );
define( 'SCREENCRAFT_PLUGIN_URL', SCREENCRAFT_URL );
define( 'SCREENCRAFT_PLUGIN_BASENAME', plugin_basename( __FILE__ ) );
/**
 * Freemius SDK Integration.
 *
 * @return Freemius|null
 */
if ( !function_exists( 'screencraft_fs' ) ) {
    /**
     * Create a helper function for easy SDK access.
     *
     * @return Freemius|null
     */
    function screencraft_fs() {
        global $screencraft_fs;
        if ( !isset( $screencraft_fs ) ) {
            // Include Freemius SDK.
            if ( file_exists( dirname( __FILE__ ) . '/vendor/freemius/start.php' ) ) {
                require_once dirname( __FILE__ ) . '/vendor/freemius/start.php';
            } elseif ( file_exists( dirname( __FILE__ ) . '/freemius/start.php' ) ) {
                require_once dirname( __FILE__ ) . '/freemius/start.php';
            }
            if ( function_exists( 'fs_dynamic_init' ) ) {
                $screencraft_fs = fs_dynamic_init( array(
                    'id'               => '46801',
                    'slug'             => 'screencraft',
                    'type'             => 'plugin',
                    'public_key'       => 'pk_8fa248142d87b89b6702fafaefe6b',
                    'is_premium'       => false,
                    'has_addons'       => false,
                    'has_paid_plans'   => false,
                    'is_org_compliant' => true,
                    'menu'             => array(
                        'slug'    => 'screencraft',
                        'support' => false,
                    ),
                    'is_live'          => true,
                ) );
            }
        }
        return $screencraft_fs;
    }

    // Init Freemius.
    screencraft_fs();
    // Signal that SDK was initiated.
    do_action( 'screencraft_fs_loaded' );
}
/**
 * Autoloader for ScreenCraft classes.
 */
spl_autoload_register( function ( $class ) {
    $prefix = 'ScreenCraft\\';
    if ( strpos( $class, $prefix ) !== 0 ) {
        return;
    }
    $relative_class = substr( $class, strlen( $prefix ) );
    $parts = explode( '\\', $relative_class );
    $class_name = array_pop( $parts );
    // Convert Class_Name to class-name according to WordPress coding standards.
    $file_name = 'class-' . strtolower( str_replace( '_', '-', $class_name ) ) . '.php';
    if ( !empty( $parts ) && 'Pro' === $parts[0] ) {
        $file_path = SCREENCRAFT_PATH . 'pro/' . $file_name;
    } else {
        $file_path = SCREENCRAFT_PATH . 'includes/' . $file_name;
    }
    if ( file_exists( $file_path ) ) {
        require_once $file_path;
    }
} );
/**
 * Load Core modules.
 */
require_once SCREENCRAFT_PATH . 'includes/class-pro-loader.php';
require_once SCREENCRAFT_PATH . 'includes/class-settings.php';
require_once SCREENCRAFT_PATH . 'includes/class-block-render.php';
require_once SCREENCRAFT_PATH . 'includes/class-plugin.php';
// Bootstrap the plugin.
add_action( 'plugins_loaded', function () {
    \ScreenCraft\Plugin::get_instance();
} );