import { __ } from '@wordpress/i18n';

/**
 * Get normalized breakpoints array from window.screencraftData.
 *
 * @return {Array<Object>} Breakpoints array.
 */
export function getBreakpoints() {
	const raw = window.screencraftData?.breakpoints;
	if ( Array.isArray( raw ) && raw.length > 0 ) {
		return [ ...raw ].sort( ( a, b ) => {
			const wA = Number( a?.width ?? a?.max ?? a?.min ?? 0 );
			const wB = Number( b?.width ?? b?.max ?? b?.min ?? 0 );
			return wB - wA;
		} );
	}

	// Fallback to defaults based on settings if array is missing or an object.
	const tabletMax = window.screencraftData?.thresholds?.tablet || window.screencraftData?.settings?.tablet_breakpoint || 1024;
	const mobileMax = window.screencraftData?.thresholds?.mobile || window.screencraftData?.settings?.mobile_breakpoint || 768;

	return [
		{
			id: 'desktop',
			label: __( 'Desktop', 'screencraft' ),
			min: tabletMax + 1,
			max: null,
			width: 1280,
			icon: 'desktop',
		},
		{
			id: 'tablet',
			label: __( 'Tablet', 'screencraft' ),
			type: 'max',
			min: 0,
			max: tabletMax,
			width: tabletMax,
			icon: 'tablet',
		},
		{
			id: 'mobile',
			label: __( 'Mobile', 'screencraft' ),
			min: 0,
			max: mobileMax,
			width: mobileMax,
			icon: 'smartphone',
		},
	];
}

/**
 * Get breakpoint by its identifier.
 *
 * @param {string} id Breakpoint ID ('desktop', 'tablet', 'mobile', or custom).
 * @return {Object|undefined}
 */
export function getBreakpointById( id ) {
	const breakpoints = getBreakpoints();
	return breakpoints.find( ( bp ) => bp.id === id ) || breakpoints[ 0 ];
}

/**
 * Get human-readable breakpoint range string (e.g., '≤ 768px', '769px – 1024px', '≥ 1025px').
 *
 * @param {Object} bp Breakpoint object.
 * @return {string}
 */
export function getBreakpointRangeLabel( bp ) {
	if ( ! bp ) {
		return '';
	}

	if ( bp.type === 'min' && ( bp.min || bp.width ) ) {
		return `≥ ${ bp.min || bp.width }px`;
	}

	if ( bp.type === 'max' && ( bp.max || bp.width ) ) {
		return `≤ ${ bp.max || bp.width }px`;
	}

	if ( bp.min && bp.max ) {
		return `${ bp.min }px – ${ bp.max }px`;
	}

	if ( bp.max && ! bp.min ) {
		return `≤ ${ bp.max }px`;
	}

	if ( bp.min && ! bp.max ) {
		return `≥ ${ bp.min }px`;
	}

	return '';
}

/**
 * Get formatted threshold label for block visibility toggles.
 *
 * @param {string} deviceId Device identifier ('desktop', 'tablet', 'mobile').
 * @return {string} Formatted range string in parentheses, e.g. '(769px – 1024px)'.
 */
export function getThresholdSubtext( deviceId ) {
	const bp = getBreakpointById( deviceId );
	const range = getBreakpointRangeLabel( bp );
	return range ? `(${ range })` : '';
}

/**
 * Resolve effective and inherited Responsive Background settings for a breakpoint.
 *
 * Breakpoints are sorted descending by width (largest first, e.g. XL Desktop -> Desktop -> Tablet -> Mobile).
 * Larger breakpoints cascade down to smaller ones until explicitly overridden (with a new image or 'none').
 *
 * @param {Object} backgroundMap Full scResponsive.background object keyed by deviceId.
 * @param {string} deviceId      Target device ID.
 * @param {Array}  breakpoints   Optional preloaded breakpoints array.
 * @return {Object} { localBg, inheritedBg, inheritedFromBp, effectiveBg }
 */
export function resolveResponsiveBackground( backgroundMap, deviceId, breakpoints = null ) {
	const bps = Array.isArray( breakpoints ) && breakpoints.length > 0 ? breakpoints : getBreakpoints();
	const bgMap = backgroundMap && typeof backgroundMap === 'object' ? backgroundMap : {};
	const localBg = bgMap[ deviceId ] && typeof bgMap[ deviceId ] === 'object' ? bgMap[ deviceId ] : {};

	let inheritedBg = null;
	let inheritedFromBp = null;
	let inheritedColor = '';

	// Walk active @media cascade excluding deviceId itself so min-width breakpoints
	// (e.g. SM Tablet >= 900px) cascade upward to wider screens and never leak into narrower ones.
	const chain = getActiveMediaCascade( deviceId, bps ).filter( ( id ) => id !== deviceId );
	for ( let i = chain.length - 1; i >= 0; i-- ) {
		const parentId = chain[ i ];
		const parentBp = bps.find( ( bp ) => bp.id === parentId ) || { id: parentId, label: parentId };
		const parentBg = bgMap[ parentId ];
		if ( parentBg && typeof parentBg === 'object' ) {
			if ( ! inheritedBg && parentBg.imageUrl ) {
				inheritedBg = parentBg;
				inheritedFromBp = parentBp;
			}
			if ( ! inheritedColor && parentBg.color ) {
				inheritedColor = parentBg.color;
			}
		}
		if ( inheritedBg && inheritedColor ) {
			break;
		}
	}

	const isExplicitNone = localBg.imageUrl === 'none';
	const effectiveImageUrl = isExplicitNone
		? 'none'
		: ( localBg.imageUrl || ( inheritedBg?.imageUrl && inheritedBg.imageUrl !== 'none' ? inheritedBg.imageUrl : '' ) );
	const effectiveColor = localBg.color || inheritedColor || '';

	const effectiveBg = isExplicitNone
		? { imageUrl: 'none', ...( effectiveColor ? { color: effectiveColor } : {} ) }
		: {
				...( inheritedBg && inheritedBg.imageUrl !== 'none' ? inheritedBg : {} ),
				...localBg,
				...( effectiveImageUrl ? { imageUrl: effectiveImageUrl } : {} ),
				...( effectiveColor ? { color: effectiveColor } : {} ),
		  };

	return {
		localBg,
		inheritedBg: inheritedBg && inheritedBg.imageUrl !== 'none' ? inheritedBg : null,
		inheritedFromBp: inheritedBg && inheritedBg.imageUrl !== 'none' ? inheritedFromBp : null,
		effectiveBg,
	};
}

/**
 * Merge defined (non-empty) keys from source onto target without overwriting with empty values.
 *
 * @param {Object} target Destination object (mutated).
 * @param {Object} source Source object.
 */
function mergeDefinedProps( target, source ) {
	if ( ! source || typeof source !== 'object' ) {
		return;
	}
	Object.keys( source ).forEach( ( key ) => {
		const val = source[ key ];
		if ( val !== undefined && val !== null && val !== '' ) {
			target[ key ] = val;
		}
	} );
}

/**
 * Determine the @media query kind ('min', 'max', or 'range') for a breakpoint.
 *
 * @param {Object} bp Breakpoint config.
 * @return {'min'|'max'|'range'}
 */
function getBpKind( bp ) {
	const type = bp?.type || '';
	const min = Number( bp?.min || 0 );
	const max = Number( bp?.max || 0 );
	if ( type === 'range' || ( min > 0 && max > 0 ) ) {
		return 'range';
	}
	if ( type === 'min' || ( min > 0 && max === 0 ) ) {
		return 'min';
	}
	return 'max';
}

/**
 * Get the representative viewport width for previewing a breakpoint.
 *
 * @param {Object} bp Breakpoint config.
 * @return {number}
 */
function getPreviewWidth( bp ) {
	const kind = getBpKind( bp );
	if ( kind === 'min' ) {
		return Number( bp?.min || bp?.width || 1280 );
	}
	if ( kind === 'range' ) {
		const min = Number( bp?.min || 0 );
		const max = Number( bp?.max || 0 );
		return Math.round( ( min + max ) / 2 );
	}
	return Number( bp?.max || bp?.width || 768 );
}

/**
 * Build the active @media cascade chain for `activeDeviceId` in exact CSS evaluation order:
 * 1. `desktop` base (`all`)
 * 2. Matching `range` breakpoints
 * 3. Matching `min-width` breakpoints sorted ascending (e.g. SM Tablet 900px -> Desktop 1101px -> XL 1440px)
 * 4. Matching `max-width` breakpoints sorted descending (e.g. Tablet 1100px -> Mobile 800px -> SM Mobile 640px)
 *
 * This guarantees `min-width` breakpoints (e.g. SM Tablet >= 900px) cascade upward to wider
 * screens and never leak into narrower `max-width` screens (e.g. Mobile <= 800px).
 *
 * @param {string} activeDeviceId Target breakpoint ID.
 * @param {Array}  breakpoints    Breakpoints array.
 * @return {string[]} Ordered list of breakpoint IDs to merge.
 */
function getActiveMediaCascade( activeDeviceId, breakpoints ) {
	const bps = Array.isArray( breakpoints ) && breakpoints.length > 0 ? breakpoints : getBreakpoints();
	const activeBp = bps.find( ( bp ) => bp.id === activeDeviceId );
	if ( ! activeBp ) {
		return [ 'desktop' ];
	}

	const previewWidth = getPreviewWidth( activeBp );
	const matchingRange = [];
	const matchingMin = [];
	const matchingMax = [];

	bps.forEach( ( bp ) => {
		if ( ! bp?.id ) {
			return;
		}
		const kind = getBpKind( bp );
		const min = Number( bp.min || bp.width || 0 );
		const max = Number( bp.max || bp.width || 0 );

		if ( kind === 'range' ) {
			if ( previewWidth >= Number( bp.min || 0 ) && previewWidth <= Number( bp.max || 0 ) ) {
				matchingRange.push( bp );
			}
		} else if ( kind === 'min' ) {
			if ( previewWidth >= min ) {
				matchingMin.push( { id: bp.id, w: min } );
			}
		} else if ( previewWidth <= max ) {
			matchingMax.push( { id: bp.id, w: max } );
		}
	} );

	matchingMin.sort( ( a, b ) => a.w - b.w );
	matchingMax.sort( ( a, b ) => b.w - a.w );

	const ordered = [
		'desktop',
		...matchingRange.map( ( bp ) => bp.id ),
		...matchingMin.map( ( item ) => item.id ),
		...matchingMax.map( ( item ) => item.id ),
	];

	// Ensure activeDeviceId is evaluated last if it's already in the list, or append it.
	const seen = [];
	ordered.forEach( ( id ) => {
		if ( ! seen.includes( id ) ) {
			seen.push( id );
		}
	} );
	if ( seen.includes( activeDeviceId ) ) {
		return [ ...seen.filter( ( id ) => id !== activeDeviceId ), activeDeviceId ];
	}
	return [ ...seen, activeDeviceId ];
}

/**
 * Resolve effective cascading styles for all style properties on `activeDeviceId`.
 *
 * @param {Object} scResponsive   Full block scResponsive attribute object.
 * @param {string} activeDeviceId Active preview breakpoint ID.
 * @param {Array}  breakpoints    Optional preloaded breakpoints array.
 * @return {Object} { spacing, textAlign, layout, typography, background }
 */
export function resolveEffectiveStyles( scResponsive, activeDeviceId, breakpoints = null ) {
	const bps = Array.isArray( breakpoints ) && breakpoints.length > 0 ? breakpoints : getBreakpoints();
	const data = scResponsive && typeof scResponsive === 'object' ? scResponsive : {};
	const chain = getActiveMediaCascade( activeDeviceId, bps );

	const spacing = { padding: {}, margin: {} };
	let textAlign = '';
	const layout = {};
	const typography = {};

	chain.forEach( ( bpId ) => {
		const bpSpacing = data.spacing?.[ bpId ];
		if ( bpSpacing && typeof bpSpacing === 'object' ) {
			mergeDefinedProps( spacing.padding, bpSpacing.padding );
			mergeDefinedProps( spacing.margin, bpSpacing.margin );
		}

		const bpAlign = data.textAlign?.[ bpId ];
		if ( typeof bpAlign === 'string' && bpAlign.trim() !== '' ) {
			textAlign = bpAlign;
		}

		mergeDefinedProps( layout, data.layout?.[ bpId ] );
		mergeDefinedProps( typography, data.typography?.[ bpId ] );
	} );

	const background = resolveResponsiveBackground( data.background, activeDeviceId, bps ).effectiveBg;

	return {
		spacing,
		textAlign,
		layout,
		typography,
		background,
	};
}
