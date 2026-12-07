/**
 * Constants and configuration for ScreenCraft.
 */

export const EXCLUDED_BLOCKS = [
	'core/list-item',
	'core/freeform',
	'core/shortcode',
];

export const DEVICES = [
	{ id: 'desktop', label: 'Desktop', icon: 'desktop' },
	{ id: 'tablet', label: 'Tablet', icon: 'tablet' },
	{ id: 'mobile', label: 'Mobile', icon: 'smartphone' },
];

export const TEXT_ALIGN_OPTIONS = [ 'left', 'center', 'right', 'justify', 'revert' ];

/**
 * Check if a specific device has any custom visibility, spacing, or text align settings.
 *
 * @param {Object} scResponsive Block scResponsive attribute.
 * @param {string} deviceKey    Device key ('desktop', 'tablet', 'mobile').
 * @return {boolean} True if device has any custom rules.
 */
export function hasDeviceSettings( scResponsive, deviceKey ) {
	if ( ! scResponsive || typeof scResponsive !== 'object' ) {
		return false;
	}
	if (
		Boolean( scResponsive.visibility?.[ deviceKey ] ) ||
		Boolean( scResponsive.hide?.[ deviceKey ] )
	) {
		return true;
	}
	const alignVal = scResponsive.textAlign?.[ deviceKey ];
	if ( typeof alignVal === 'string' && TEXT_ALIGN_OPTIONS.includes( alignVal ) ) {
		return true;
	}
	const spacing = scResponsive.spacing;
	if ( spacing && typeof spacing === 'object' ) {
		const devSpacing = spacing[ deviceKey ];
		if ( devSpacing && typeof devSpacing === 'object' ) {
			const hasVal = ( obj ) =>
				obj &&
				typeof obj === 'object' &&
				Object.values( obj ).some( ( v ) => v !== undefined && v !== null && v !== '' );
			if ( hasVal( devSpacing.padding ) || hasVal( devSpacing.margin ) ) {
				return true;
			}
		}
		const hasVal = ( obj ) =>
			obj &&
			typeof obj === 'object' &&
			Object.values( obj ).some( ( v ) => v !== undefined && v !== null && v !== '' );
		if ( hasVal( spacing.padding?.[ deviceKey ] ) || hasVal( spacing.margin?.[ deviceKey ] ) ) {
			return true;
		}
	}
	const devLayout = scResponsive.layout?.[ deviceKey ];
	if ( devLayout && typeof devLayout === 'object' ) {
		if (
			Object.values( devLayout ).some(
				( v ) => v !== undefined && v !== null && String( v ).trim() !== ''
			)
		) {
			return true;
		}
	}
	const devBg = scResponsive.background?.[ deviceKey ];
	if ( devBg && typeof devBg === 'object' ) {
		if (
			Object.values( devBg ).some(
				( v ) => v !== undefined && v !== null && String( v ).trim() !== ''
			)
		) {
			return true;
		}
	}
	const devTypo = scResponsive.typography?.[ deviceKey ];
	if ( devTypo && typeof devTypo === 'object' ) {
		if (
			Object.values( devTypo ).some(
				( v ) => v !== undefined && v !== null && String( v ).trim() !== ''
			)
		) {
			return true;
		}
	}
	return false;
}
