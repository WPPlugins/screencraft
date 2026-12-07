import { addFilter } from '@wordpress/hooks';
import { EXCLUDED_BLOCKS } from '../utils/constants';

/**
 * Register single scResponsive attribute on allowed block types.
 *
 * @param {Object} settings Original block settings.
 * @param {string} name     Block name (e.g. 'core/paragraph', 'core/list-item').
 * @return {Object} Augmented block settings.
 */
export function addResponsiveAttributes( settings, name ) {
	// Isolate InnerBlocks: never register attributes on excluded child blocks like core/list-item.
	if ( EXCLUDED_BLOCKS.includes( name ) ) {
		return settings;
	}

	if ( typeof settings.attributes !== 'undefined' ) {
		settings.attributes = {
			...settings.attributes,
			scResponsive: {
				type: 'object',
				default: {},
			},
		};
	}

	return settings;
}

export function registerAttributesHook() {
	addFilter(
		'blocks.registerBlockType',
		'screencraft/register-responsive-attributes',
		addResponsiveAttributes
	);
}
