<?php
/**
 * Pro Loader & License verification.
 *
 * @package ScreenCraft
 */

namespace ScreenCraft;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Check whether the user has access to Pro features.
 *
 * @return bool
 */
function screencraft_is_pro() {
	if ( function_exists( 'screencraft_fs' ) && screencraft_fs() ) {
		// Freemius premium check.
		if ( method_exists( screencraft_fs(), 'can_use_premium_code__premium_only' ) ) {
			return screencraft_fs()->can_use_premium_code__premium_only();
		}
		if ( method_exists( screencraft_fs(), 'can_use_premium_code' ) ) {
			return screencraft_fs()->can_use_premium_code();
		}
	}

	// Fallback check for local development / testing without active Freemius keys.
	return defined( 'SCREENCRAFT_DEV_PRO_ENABLED' ) && SCREENCRAFT_DEV_PRO_ENABLED;
}

/**
 * Bootstrap Pro module if present and licensed.
 */
function screencraft_load_pro() {
	if ( class_exists( '\ScreenCraft\Pro\Init' ) ) {
		return;
	}

	if ( file_exists( SCREENCRAFT_PATH . 'pro/class-pro-init.php' ) ) {
		require_once SCREENCRAFT_PATH . 'pro/class-pro-init.php';

		if ( class_exists( '\ScreenCraft\Pro\Init' ) ) {
			\ScreenCraft\Pro\Init::get_instance();
		}
	}
}
