/**
 * Editor Live Styles Manager.
 *
 * Injects and synchronizes real-time CSS rules for blocks into both the parent window
 * and Gutenberg's iframed canvas (iframe[name="editor-canvas"]).
 */

import { applyFilters } from '@wordpress/hooks';
import { getBreakpoints } from './breakpoints';

const STYLE_ID = 'sc-editor-live-spacing';
const BADGES_ROOT_ID = 'sc-canvas-badges-root';

// Registry of block CSS rules: Map<clientId, cssString>
const blockSpacingRegistry = new Map();
// Registry of active-hidden opaque badges: Map<clientId, labelString>
const hiddenBadgeRegistry = new Map();
const trackedBadgeDocs = new WeakSet();

/**
 * Get all document contexts where editor blocks might reside (main window + iframe).
 *
 * @return {Array<Document>} Array of documents.
 */
function getEditorDocuments() {
	const docs = [ document ];
	const iframe = document.querySelector( 'iframe[name="editor-canvas"]' );
	if ( iframe && iframe.contentDocument ) {
		docs.push( iframe.contentDocument );
	}
	return docs;
}

const LENGTH_UNITS = 'px|em|rem|%|vw|vh|vmin|vmax|svw|svh|lvw|lvh|dvw|dvh|ch|ex|cm|mm|in|pt|pc';
const LENGTH_RE = new RegExp( `^[+-]?(?:\\d+|\\d*\\.\\d+)(?:${ LENGTH_UNITS })?$`, 'i' );
const VAR_RE = /^var\(\s*--[a-zA-Z0-9_-]+\s*\)$/;
const MATH_RE = /^(?:calc|min|max|clamp)\([0-9a-zA-Z%+\-*/.,\s()_]+\)$/i;

/**
 * Normalize and strictly validate a CSS length value.
 *
 * Mirrors Block_Render::normalize_css_value() on the server. Attribute data is
 * user-controlled, and these values are written into <style> tags of the editor
 * (parent document and canvas iframe), so anything that is not a plain length,
 * keyword, CSS variable or math function is dropped. This prevents breaking out
 * of the declaration (`;`, `{`, `}`) and injecting arbitrary CSS rules.
 *
 * @param {string|number} val Value from BoxControl (e.g., '80', 80, '2rem', '0').
 * @return {string} Safe CSS string (e.g., '80px', '2rem') or '' when invalid.
 */
export function normalizeCssUnit( val ) {
	if (
		val === undefined ||
		val === null ||
		typeof val === 'boolean' ||
		typeof val === 'object'
	) {
		return '';
	}
	let str = String( val ).trim();
	if ( ! str ) {
		return '';
	}
	// Transform WordPress internal preset format: var:preset|spacing|40 -> var(--wp--preset--spacing--40)
	if ( str.includes( 'var:preset|' ) ) {
		str = str.replace(
			/var:preset\|([a-zA-Z0-9_-]+)\|([a-zA-Z0-9_-]+)/g,
			'var(--wp--preset--$1--$2)'
		);
	}
	// If pure number or decimal without unit (e.g. '80', '0', '-25', 80), append 'px'.
	if ( /^-?\d+(\.\d+)?$/.test( str ) ) {
		return `${ str }px`;
	}
	if ( LENGTH_RE.test( str ) || VAR_RE.test( str ) ) {
		return str;
	}
	if ( [ 'auto', 'revert', 'unset' ].includes( str.toLowerCase() ) ) {
		return str.toLowerCase();
	}
	const opens = ( str.match( /\(/g ) || [] ).length;
	const closes = ( str.match( /\)/g ) || [] ).length;
	if ( MATH_RE.test( str ) && opens === closes ) {
		return str;
	}
	return '';
}

/**
 * Sync all registered block rules to the editor documents.
 */
function syncLiveStyles() {
	const allRules = Array.from( blockSpacingRegistry.values() ).join( '\n' );
	const badgeCss =
		hiddenBadgeRegistry.size > 0
			? `\n#${ BADGES_ROOT_ID } { position: absolute; top: 0; left: 0; width: 0; height: 0; pointer-events: none; z-index: 99999; }\n.sc-canvas-hidden-badge { position: absolute; background: #1e1e1e; color: #ffffff; opacity: 1; font-size: 11px; line-height: 1.4; padding: 2px 6px; border-radius: 3px; pointer-events: none; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif; font-weight: 500; white-space: nowrap; transform: translateX(-100%); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); }`
			: '';
	const docs = getEditorDocuments();

	docs.forEach( ( doc ) => {
		let styleTag = doc.getElementById( STYLE_ID );
		if ( ! styleTag ) {
			styleTag = doc.createElement( 'style' );
			styleTag.id = STYLE_ID;
			doc.head.appendChild( styleTag );
		}
		styleTag.textContent = allRules + badgeCss;
	} );

	syncHiddenBadges( docs );
}

/**
 * Position and sync 100%-opaque floating badges outside dimmed [data-block] elements
 * so `opacity: 0.35` on the hidden block never fades the badge itself.
 *
 * @param {Document[]} docs Editor documents.
 */
function positionHiddenBadgesInDoc( doc ) {
	if ( ! doc?.body ) {
		return;
	}
	let root = doc.getElementById( BADGES_ROOT_ID );
	if ( hiddenBadgeRegistry.size === 0 ) {
		if ( root ) {
			root.remove();
		}
		return;
	}

	const win = doc.defaultView || window;
	const scrollX = win.scrollX || doc.documentElement?.scrollLeft || 0;
	const scrollY = win.scrollY || doc.documentElement?.scrollTop || 0;

	if ( ! root ) {
		root = doc.createElement( 'div' );
		root.id = BADGES_ROOT_ID;
		doc.body.appendChild( root );
	}

	// Remove stale badges.
	Array.from( root.children ).forEach( ( child ) => {
		const id = child.getAttribute( 'data-sc-badge-for' );
		if ( ! id || ! hiddenBadgeRegistry.has( id ) ) {
			child.remove();
		}
	} );

	hiddenBadgeRegistry.forEach( ( label, clientId ) => {
		const blockEl = doc.querySelector( `[data-block="${ clientId }"], #block-${ clientId }` );
		let badge = root.querySelector( `[data-sc-badge-for="${ clientId }"]` );
		if ( ! blockEl ) {
			if ( badge ) {
				badge.remove();
			}
			return;
		}
		if ( ! badge ) {
			badge = doc.createElement( 'div' );
			badge.className = 'sc-canvas-hidden-badge';
			badge.setAttribute( 'data-sc-badge-for', clientId );
			root.appendChild( badge );
		}
		if ( badge.textContent !== label ) {
			badge.textContent = label;
		}
		const rect = blockEl.getBoundingClientRect();
		if ( rect.width === 0 && rect.height === 0 ) {
			badge.style.display = 'none';
			return;
		}
		badge.style.display = 'block';
		badge.style.top = `${ Math.round( rect.top + scrollY + 4 ) }px`;
		badge.style.left = `${ Math.round( rect.right + scrollX - 4 ) }px`;
	} );
}

function syncHiddenBadges( docs = getEditorDocuments() ) {
	docs.forEach( ( doc ) => {
		if ( ! trackedBadgeDocs.has( doc ) && doc.defaultView ) {
			trackedBadgeDocs.add( doc );
			const reposition = () => {
				if ( hiddenBadgeRegistry.size > 0 ) {
					positionHiddenBadgesInDoc( doc );
				}
			};
			doc.defaultView.addEventListener( 'resize', reposition, { passive: true } );
			doc.addEventListener( 'scroll', reposition, { passive: true, capture: true } );
			if ( typeof doc.defaultView.ResizeObserver === 'function' && doc.body ) {
				const ro = new doc.defaultView.ResizeObserver( reposition );
				ro.observe( doc.body );
			}
		}
		positionHiddenBadgesInDoc( doc );
	} );
}

const VALID_TEXT_ALIGNS = [ 'left', 'center', 'right', 'justify', 'revert' ];

/**
 * Update real-time live spacing, text-align, layout, and background rules for a specific block.
 *
 * @param {string}   clientId               Block client ID.
 * @param {Object}   deviceSpacing          Spacing for active device { padding: {...}, margin: {...} }.
 * @param {boolean}  isFullOrWide           Whether block is alignfull or alignwide.
 * @param {string}   blockName              Block name (e.g., 'acf/callout', 'core/paragraph').
 * @param {boolean}  isHiddenOnActiveDevice Whether block is hidden on the active device.
 * @param {string}   activeDeviceName       Active device name ('desktop', 'tablet', 'mobile').
 * @param {string[]} allHiddenDevices       List of all devices where block is hidden.
 * @param {string}   deviceTextAlign        Text alignment for active device ('left'|'center'|'right'|'justify'|'').
 * @param {Object}   deviceLayout           Pro layout rules for active device.
 * @param {Object}   deviceBackground       Pro background rules for active device.
 */
export function updateBlockLiveSpacing(
	clientId,
	deviceSpacing,
	isFullOrWide = false,
	blockName = '',
	isHiddenOnActiveDevice = false,
	activeDeviceName = 'desktop',
	allHiddenDevices = [],
	deviceTextAlign = '',
	deviceLayout = {},
	deviceBackground = {},
	deviceTypography = {}
) {
	if ( ! clientId ) {
		return;
	}

	const padding = deviceSpacing?.padding || {};
	const margin = deviceSpacing?.margin || {};
	const paddingDeclarations = [];
	const marginDeclarations = [];

	// Padding properties (both physical and logical to override theme styles).
	const pTop = normalizeCssUnit( padding.top );
	if ( pTop ) {
		paddingDeclarations.push( `padding-top: ${ pTop } !important;` );
		paddingDeclarations.push( `padding-block-start: ${ pTop } !important;` );
	}
	const pBottom = normalizeCssUnit( padding.bottom );
	if ( pBottom ) {
		paddingDeclarations.push( `padding-bottom: ${ pBottom } !important;` );
		paddingDeclarations.push( `padding-block-end: ${ pBottom } !important;` );
	}
	const pLeft = normalizeCssUnit( padding.left );
	if ( pLeft ) {
		paddingDeclarations.push( `padding-left: ${ pLeft } !important;` );
		paddingDeclarations.push( `padding-inline-start: ${ pLeft } !important;` );
	}
	const pRight = normalizeCssUnit( padding.right );
	if ( pRight ) {
		paddingDeclarations.push( `padding-right: ${ pRight } !important;` );
		paddingDeclarations.push( `padding-inline-end: ${ pRight } !important;` );
	}

	// Margin vertical properties (both physical and logical).
	const mTop = normalizeCssUnit( margin.top );
	if ( mTop ) {
		marginDeclarations.push( `margin-top: ${ mTop } !important;` );
		marginDeclarations.push( `margin-block-start: ${ mTop } !important;` );
	}
	const mBottom = normalizeCssUnit( margin.bottom );
	if ( mBottom ) {
		marginDeclarations.push( `margin-bottom: ${ mBottom } !important;` );
		marginDeclarations.push( `margin-block-end: ${ mBottom } !important;` );
	}

	// Apply horizontal margin only if explicitly defined and block is not full-width or wide.
	// Untouched sides remain undefined, preserving default layout auto-centering.
	if ( ! isFullOrWide ) {
		const mLeft = normalizeCssUnit( margin.left );
		if ( mLeft ) {
			marginDeclarations.push( `margin-left: ${ mLeft } !important;` );
			marginDeclarations.push( `margin-inline-start: ${ mLeft } !important;` );
		}
		const mRight = normalizeCssUnit( margin.right );
		if ( mRight ) {
			marginDeclarations.push( `margin-right: ${ mRight } !important;` );
			marginDeclarations.push( `margin-inline-end: ${ mRight } !important;` );
		}
	}

	const rules = [];

	// Visibility ghost state & badge: never apply `display: none` inside the editor canvas.
	const breakpoints = getBreakpoints();
	const formatDeviceLabel = ( id ) => {
		const match = breakpoints.find( ( bp ) => bp.id === id );
		if ( match?.label ) {
			return match.label;
		}
		return id ? id.charAt( 0 ).toUpperCase() + id.slice( 1 ) : 'Device';
	};

	const hiddenList = Array.isArray( allHiddenDevices ) && allHiddenDevices.length > 0
		? allHiddenDevices
		: isHiddenOnActiveDevice && activeDeviceName
			? [ activeDeviceName ]
			: [];
	const hiddenLabels = hiddenList.map( formatDeviceLabel ).join( ', ' );

	if ( isHiddenOnActiveDevice ) {
		// Case A: Block IS hidden on the active preview device. Apply ghost opacity to the block,
		// and render the badge in #sc-canvas-badges-root outside [data-block] so it stays 100% opaque.
		const label = hiddenLabels || 'Device';
		hiddenBadgeRegistry.set( clientId, `Hidden on ${ label }` );
		rules.push(
			`/* Hidden on ${ label } */ [data-block="${ clientId }"], #block-${ clientId } { opacity: 0.35 !important; outline: 1px dashed #8c8f94 !important; outline-offset: -1px; position: relative !important; transition: opacity 0.18s ease !important; }`
		);
	} else if ( hiddenLabels ) {
		hiddenBadgeRegistry.delete( clientId );
		// Case B: Block is VISIBLE on the active preview device, but hidden on one or more OTHER devices.
		// Keep block at full opacity 1, and smoothly fade in subtle badge on hover or selection.
		// Uses ::before (never ::after) so Gutenberg's native .is-selected::after focus ring stays intact.
		rules.push(
			`[data-block="${ clientId }"], #block-${ clientId } { position: relative !important; }`
		);
		rules.push(
			`[data-block="${ clientId }"]::before, #block-${ clientId }::before { content: "Hidden: ${ hiddenLabels }" !important; position: absolute !important; top: 4px !important; right: 4px !important; bottom: auto !important; left: auto !important; width: auto !important; height: auto !important; margin: 0 !important; border: none !important; box-shadow: none !important; background: rgba(30, 30, 30, 0.75) !important; color: #ffffff !important; font-size: 10px !important; line-height: 1.4 !important; padding: 2px 6px !important; border-radius: 3px !important; pointer-events: none !important; z-index: 20 !important; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif !important; font-weight: 500 !important; opacity: 0 !important; transform: translateY(-2px) !important; transition: opacity 0.18s ease, transform 0.18s ease !important; }`
		);
		rules.push(
			`[data-block="${ clientId }"]:hover::before, [data-block="${ clientId }"].is-selected::before, #block-${ clientId }:hover::before, #block-${ clientId }.is-selected::before { opacity: 1 !important; transform: translateY(0) !important; }`
		);
	} else {
		hiddenBadgeRegistry.delete( clientId );
	}

	// Margin rules always apply to the outer editor block container.
	if ( marginDeclarations.length > 0 ) {
		rules.push( `[data-block="${ clientId }"], #block-${ clientId } { ${ marginDeclarations.join( ' ' ) } }` );
	}

	// Padding rules:
	// ACF blocks wrap their rendered PHP template inside a Gutenberg wrapper (.acf-block-component).
	// Padding applied to the wrapper causes space outside the block.
	// For ACF blocks, wrapper padding is reset to 0, and responsive padding applies directly to inner visual elements.
	if ( paddingDeclarations.length > 0 ) {
		const isAcf = Boolean( blockName && blockName.startsWith( 'acf/' ) );
		if ( isAcf ) {
			rules.push( `[data-block="${ clientId }"].acf-block-component, [data-block="${ clientId }"][data-type^="acf/"] { padding: 0 !important; }` );
			rules.push( `[data-block="${ clientId }"].acf-block-component > *:not(style):not(script), [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):not(script) { ${ paddingDeclarations.join( ' ' ) } }` );
		} else {
			// Support standard core blocks while keeping universal ACF fallback
			rules.push( `[data-block="${ clientId }"]:not(.acf-block-component):not([data-type^="acf/"]), #block-${ clientId }:not(.acf-block-component):not([data-type^="acf/"]) { ${ paddingDeclarations.join( ' ' ) } }` );
			rules.push( `[data-block="${ clientId }"].acf-block-component > *:not(style):not(script), [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):not(script) { ${ paddingDeclarations.join( ' ' ) } }` );
			rules.push( `[data-block="${ clientId }"].acf-block-component { padding: 0 !important; }` );
		}
	}

	// Text Align rules (Free Core).
	const cleanTextAlign = VALID_TEXT_ALIGNS.includes( String( deviceTextAlign || '' ).toLowerCase() )
		? String( deviceTextAlign ).toLowerCase()
		: '';
	if ( cleanTextAlign ) {
		const isAcf = Boolean( blockName && blockName.startsWith( 'acf/' ) );
		rules.push( `[data-block="${ clientId }"], #block-${ clientId } { text-align: ${ cleanTextAlign } !important; }` );
		if ( isAcf ) {
			rules.push( `[data-block="${ clientId }"].acf-block-component > *:not(style):not(script), [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):not(script) { text-align: ${ cleanTextAlign } !important; }` );
		}
	}

	const proRules = applyFilters( 'screencraft.proEditorLiveCss', [], {
		clientId,
		blockName,
		deviceLayout,
		deviceBackground,
		deviceTypography,
		normalizeCssUnit,
	} );
	if ( Array.isArray( proRules ) && proRules.length > 0 ) {
		rules.push( ...proRules );
	}

	if ( rules.length > 0 ) {
		blockSpacingRegistry.set( clientId, rules.join( '\n' ) );
	} else {
		blockSpacingRegistry.delete( clientId );
	}

	syncLiveStyles();
}

/**
 * Remove live spacing rules for a block when unmounted.
 *
 * @param {string} clientId Block client ID.
 */
export function removeBlockLiveSpacing( clientId ) {
	const removedBadge = hiddenBadgeRegistry.delete( clientId );
	const removedStyle = blockSpacingRegistry.delete( clientId );
	if ( removedBadge || removedStyle ) {
		syncLiveStyles();
	}
}

const VISUALIZER_STYLE_ID = 'sc-spacing-visualizer-style';

/**
 * Calculate visualizer offset and border string.
 *
 * @param {string} val   Unit string (e.g. '105px', '2rem').
 * @param {string} color CSS color string.
 * @return {Object} { offset, border }
 */
function getVisualizerOffsetAndBorder( val, color ) {
	const unitVal = normalizeCssUnit( val );
	if ( ! unitVal || unitVal === '0' || unitVal === '0px' ) {
		return { offset: '0px', border: '0px solid transparent' };
	}
	// In CSS border-width cannot be negative. If value is negative (e.g. -20px),
	// use absolute value with dashed border style for clear visual distinction.
	const isNegative = unitVal.startsWith( '-' );
	const absVal = isNegative ? unitVal.slice( 1 ) : unitVal;

	return {
		offset: `calc(-1 * ${ unitVal })`,
		border: `${ absVal } ${ isNegative ? 'dashed' : 'solid' } ${ color }`,
	};
}

/**
 * Trigger live highlight overlay on the block in the editor canvas.
 *
 * @param {string|null} clientId     Block client ID or null to clear.
 * @param {string|null} type         'padding' | 'margin' | null.
 * @param {Object}      activeValues Spacing values for active device { top, right, bottom, left }.
 * @param {string}      blockName    Block name (e.g., 'acf/callout', 'core/paragraph').
 */
export function setSpacingVisualizer( clientId, type, activeValues = {}, blockName = '' ) {
	const docs = getEditorDocuments();

	if ( ! clientId || ! type ) {
		docs.forEach( ( doc ) => {
			const el = doc.getElementById( VISUALIZER_STYLE_ID );
			if ( el ) {
				el.textContent = '';
			}
		} );
		return;
	}

	let blockEl = null;
	for ( const doc of docs ) {
		blockEl = doc.querySelector( `[data-block="${ clientId }"], #block-${ clientId }` );
		if ( blockEl ) {
			break;
		}
	}

	const isAcf = Boolean(
		( blockName && blockName.startsWith( 'acf/' ) ) ||
		( blockEl && ( blockEl.classList.contains( 'acf-block-component' ) || blockEl.getAttribute( 'data-type' )?.startsWith( 'acf/' ) ) )
	);

	let baseSelector = `[data-block="${ clientId }"], #block-${ clientId }`;
	let beforeSelector = `[data-block="${ clientId }"]::before, #block-${ clientId }::before`;
	let afterSelector = `[data-block="${ clientId }"]::after, #block-${ clientId }::after`;
	let measureEl = blockEl;

	// For ACF blocks, padding applies to the inner rendered root element, not the outer editor component wrapper.
	if ( type === 'padding' && isAcf ) {
		baseSelector = `[data-block="${ clientId }"].acf-block-component > *:not(style):first-child, [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):first-child`;
		beforeSelector = `[data-block="${ clientId }"].acf-block-component > *:not(style):first-child::before, [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):first-child::before`;
		afterSelector = `[data-block="${ clientId }"].acf-block-component > *:not(style):first-child::after, [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):first-child::after`;
		if ( blockEl ) {
			const innerChild = Array.from( blockEl.children ).find( ( child ) => child.tagName !== 'STYLE' ) || blockEl.firstElementChild;
			if ( innerChild ) {
				measureEl = innerChild;
			}
		}
	}

	// Query DOM computed style as reliable fallback if values are not provided directly.
	const computed = measureEl && measureEl.ownerDocument?.defaultView
		? measureEl.ownerDocument.defaultView.getComputedStyle( measureEl )
		: null;

	const getVal = ( side, prop ) => {
		if ( activeValues && activeValues[ side ] !== undefined && activeValues[ side ] !== null && activeValues[ side ] !== '' ) {
			return normalizeCssUnit( activeValues[ side ] );
		}
		if ( computed ) {
			const compVal = computed.getPropertyValue( prop );
			if ( compVal && compVal !== '0px' && compVal !== 'auto' ) {
				return compVal;
			}
		}
		return '0px';
	};

	let css = '';

	if ( type === 'padding' ) {
		const pTop = getVal( 'top', 'padding-top' );
		const pBottom = getVal( 'bottom', 'padding-bottom' );
		const pLeft = getVal( 'left', 'padding-left' );
		const pRight = getVal( 'right', 'padding-right' );

		css = `
			${ baseSelector } {
				position: relative !important;
				outline: 1px dashed rgba(56, 88, 233, 0.7) !important;
			}
			${ beforeSelector } {
				content: "" !important;
				position: absolute !important;
				top: 0 !important;
				bottom: 0 !important;
				left: 0 !important;
				right: 0 !important;
				width: auto !important;
				height: auto !important;
				border-radius: inherit !important;
				border-top: ${ pTop } solid rgba(56, 88, 233, 0.25) !important;
				border-bottom: ${ pBottom } solid rgba(56, 88, 233, 0.25) !important;
				border-left: ${ pLeft } solid rgba(56, 88, 233, 0.25) !important;
				border-right: ${ pRight } solid rgba(56, 88, 233, 0.25) !important;
				box-sizing: border-box !important;
				pointer-events: none !important;
				z-index: 99998 !important;
				background: transparent !important;
				outline: 1px dashed rgba(56, 88, 233, 0.6) !important;
				outline-offset: -1px !important;
			}
			${ afterSelector } {
				content: "PADDING" !important;
				position: absolute !important;
				top: 4px !important;
				right: 4px !important;
				bottom: auto !important;
				left: auto !important;
				width: auto !important;
				height: auto !important;
				display: block !important;
				font-size: 9px !important;
				font-weight: 700 !important;
				font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
				background: #3858e9 !important;
				color: #ffffff !important;
				padding: 1px 5px !important;
				border-radius: 2px !important;
				letter-spacing: 0.5px !important;
				pointer-events: none !important;
				z-index: 99999 !important;
				line-height: 1.3 !important;
				opacity: 1 !important;
				transform: none !important;
			}
		`;
	} else if ( type === 'margin' ) {
		const color = 'rgba(235, 94, 40, 0.35)';
		const topVal = getVal( 'top', 'margin-top' );
		const bottomVal = getVal( 'bottom', 'margin-bottom' );
		const leftVal = getVal( 'left', 'margin-left' );
		const rightVal = getVal( 'right', 'margin-right' );

		const top = getVisualizerOffsetAndBorder( topVal, color );
		const bottom = getVisualizerOffsetAndBorder( bottomVal, color );
		const left = getVisualizerOffsetAndBorder( leftVal, color );
		const right = getVisualizerOffsetAndBorder( rightVal, color );

		css = `
			${ baseSelector } {
				position: relative !important;
				outline: 1px dashed rgba(235, 94, 40, 0.6) !important;
			}
			${ beforeSelector } {
				content: "" !important;
				position: absolute !important;
				top: ${ top.offset } !important;
				bottom: ${ bottom.offset } !important;
				left: ${ left.offset } !important;
				right: ${ right.offset } !important;
				width: auto !important;
				height: auto !important;
				border-radius: inherit !important;
				border-top: ${ top.border } !important;
				border-bottom: ${ bottom.border } !important;
				border-left: ${ left.border } !important;
				border-right: ${ right.border } !important;
				box-sizing: border-box !important;
				pointer-events: none !important;
				z-index: 99998 !important;
				outline: 2px dashed rgba(235, 94, 40, 0.8) !important;
				outline-offset: -1px !important;
				background: transparent !important;
			}
			${ afterSelector } {
				content: "MARGIN" !important;
				position: absolute !important;
				top: calc(${ top.offset } - 20px) !important;
				right: ${ right.offset } !important;
				bottom: auto !important;
				left: auto !important;
				width: auto !important;
				height: auto !important;
				display: block !important;
				font-size: 9px !important;
				font-weight: 700 !important;
				font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
				background: #eb5e28 !important;
				color: #ffffff !important;
				padding: 1px 5px !important;
				border-radius: 2px !important;
				letter-spacing: 0.5px !important;
				pointer-events: none !important;
				z-index: 99999 !important;
				line-height: 1.3 !important;
				opacity: 1 !important;
				transform: none !important;
			}
		`;
	}

	docs.forEach( ( doc ) => {
		let styleTag = doc.getElementById( VISUALIZER_STYLE_ID );
		if ( ! styleTag ) {
			styleTag = doc.createElement( 'style' );
			styleTag.id = VISUALIZER_STYLE_ID;
			doc.head.appendChild( styleTag );
		}
		styleTag.textContent = css;
	} );
}
