import { addFilter } from '@wordpress/hooks';
import { registerAttributesHook } from './register-attributes';
import { registerBlockEditHook } from './with-responsive-controls';

/**
 * Filter to disable native WordPress Core Spacing and/or Block Visibility controls when enabled in plugin settings.
 */
export function registerCoreSettingFilters() {
	const disableSpacing = Boolean( window.screencraftData?.disableCoreSpacing );
	const disableVisibility = Boolean( window.screencraftData?.disableCoreVisibility );

	if ( disableSpacing || disableVisibility ) {
		addFilter(
			'blockEditor.useSetting.before',
			'screencraft/disable-core-controls',
			( settingValue, settingPath ) => {
				if ( disableSpacing && ( settingPath === 'spacing.padding' || settingPath === 'spacing.margin' ) ) {
					return false;
				}
				if ( disableVisibility && ( settingPath === 'blockVisibility' || String( settingPath ).startsWith( 'blockVisibility.' ) ) ) {
					return false;
				}
				return settingValue;
			}
		);
	}
}

export function initHooks() {
	registerAttributesHook();
	registerBlockEditHook();
	registerCoreSettingFilters();
}
