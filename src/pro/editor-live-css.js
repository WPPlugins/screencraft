/**
 * Pro Editor Live Styles Generator.
 *
 * Registers the `screencraft.proEditorLiveCss` filter so Pro Layout, Background,
 * and Typography CSS rules are only bundled and loaded when Pro is active.
 */
import { addFilter } from '@wordpress/hooks';

const VALID_DIRECTIONS = [ 'row', 'row-reverse', 'column', 'column-reverse', 'revert' ];
const VALID_JUSTIFY = [ 'flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly', 'revert' ];
const VALID_ALIGN = [ 'flex-start', 'center', 'flex-end', 'stretch', 'revert' ];
const VALID_WRAP = [ 'wrap', 'nowrap', 'revert' ];
const VALID_BG_SIZES = [ 'cover', 'contain', 'auto', 'revert' ];
const VALID_BG_REPEATS = [ 'no-repeat', 'repeat', 'repeat-x', 'repeat-y', 'revert' ];
const BG_POS_RE = /^(?:left|center|right|top|bottom|\d+(?:\.\d+)?%)(?:\s+(?:left|center|right|top|bottom|\d+(?:\.\d+)?%))?$/i;
const VALID_FONT_WEIGHTS = [ '100', '200', '300', '400', '500', '600', '700', '800', '900', 'normal', 'bold', 'revert' ];
const VALID_TEXT_TRANSFORMS = [ 'none', 'uppercase', 'lowercase', 'capitalize', 'revert' ];

function sanitizeCssUrl( raw ) {
	if ( typeof raw !== 'string' ) {
		return '';
	}
	const url = raw.trim();
	if ( ! url || /['"()\\;\r\n]/.test( url ) ) {
		return '';
	}
	if ( /^(?:https?:\/\/|\/)/i.test( url ) ) {
		return url;
	}
	return '';
}

function sanitizeCssColor( raw ) {
	if ( typeof raw !== 'string' ) {
		return '';
	}
	let val = raw.trim();
	if ( ! val ) {
		return '';
	}
	if ( val.includes( 'var:preset|' ) ) {
		val = val.replace(
			/var:preset\|([a-zA-Z0-9_-]+)\|([a-zA-Z0-9_-]+)/g,
			'var(--wp--preset--$1--$2)'
		);
	}
	if (
		/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test( val ) ||
		/^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%\s,\/]+\s*\)$/i.test( val ) ||
		/^var\(\s*--[a-zA-Z0-9_-]+\s*\)$/.test( val )
	) {
		return val;
	}
	if ( [ 'transparent', 'inherit', 'initial', 'currentcolor', 'revert', 'unset' ].includes( val.toLowerCase() ) ) {
		return val.toLowerCase();
	}
	return '';
}

addFilter(
	'screencraft.proEditorLiveCss',
	'screencraft/pro-editor-live-css',
	( rules, { clientId, blockName, deviceLayout, deviceBackground, deviceTypography, normalizeCssUnit } ) => {
		const nextRules = Array.isArray( rules ) ? [ ...rules ] : [];

		// Pro Responsive Layout rules (Flex / Grid Direction, Alignment, Gap & Order).
		if ( deviceLayout && typeof deviceLayout === 'object' ) {
			const containerDeclarations = [];
			const dir = String( deviceLayout.direction || '' ).toLowerCase().trim();
			if ( VALID_DIRECTIONS.includes( dir ) ) {
				if ( dir === 'revert' ) {
					containerDeclarations.push( 'display: revert !important;' );
					containerDeclarations.push( 'flex-direction: revert !important;' );
				} else {
					containerDeclarations.push( 'display: flex !important;' );
					containerDeclarations.push( `flex-direction: ${ dir } !important;` );
				}
			}
			const wrap = String( deviceLayout.wrap || '' ).toLowerCase().trim();
			if ( VALID_WRAP.includes( wrap ) ) {
				containerDeclarations.push( `flex-wrap: ${ wrap } !important;` );
			}

			const justify = String( deviceLayout.justify || '' ).toLowerCase().trim();
			if ( VALID_JUSTIFY.includes( justify ) ) {
				containerDeclarations.push( `justify-content: ${ justify } !important;` );
			}
			const align = String( deviceLayout.align || '' ).toLowerCase().trim();
			if ( VALID_ALIGN.includes( align ) ) {
				containerDeclarations.push( `align-items: ${ align } !important;` );
			}
			const rawGap = String( deviceLayout.gap || '' ).trim().toLowerCase();
			const gap = rawGap === 'revert' ? 'revert' : normalizeCssUnit( deviceLayout.gap );
			if ( gap ) {
				containerDeclarations.push( `gap: ${ gap } !important;` );
			}

			if ( containerDeclarations.length > 0 ) {
				const declStr = containerDeclarations.join( ' ' );
				nextRules.push(
					`[data-block="${ clientId }"] > .block-editor-block-list__layout:not([data-block]), [data-block="${ clientId }"].acf-block-component > *:not(style):not(script), [data-block="${ clientId }"]:not(:has(> .block-editor-block-list__layout:not([data-block]))):not(.acf-block-component) { ${ declStr } }`
				);
			}

			const rawOrder = String( deviceLayout.order ?? '' ).trim().toLowerCase();
			if ( rawOrder === 'revert' ) {
				nextRules.push( `[data-block="${ clientId }"], #block-${ clientId } { order: revert !important; }` );
			} else if ( /^-?\d+$/.test( rawOrder ) ) {
				const orderVal = parseInt( rawOrder, 10 );
				nextRules.push( `[data-block="${ clientId }"], #block-${ clientId } { order: ${ orderVal } !important; }` );
			}
		}

		// Pro Responsive Background rules.
		if ( deviceBackground && typeof deviceBackground === 'object' ) {
			const bgDeclarations = [];
			if ( deviceBackground.color ) {
				const safeColor = sanitizeCssColor( deviceBackground.color );
				if ( safeColor ) {
					bgDeclarations.push( `background-color: ${ safeColor } !important;` );
				}
			}
			const rawUrl = typeof deviceBackground.imageUrl === 'string' ? deviceBackground.imageUrl.trim() : '';
			if ( rawUrl.toLowerCase() === 'none' ) {
				bgDeclarations.push( 'background-image: none !important;' );
			} else if ( rawUrl ) {
				const safeUrl = sanitizeCssUrl( rawUrl );
				if ( safeUrl ) {
					bgDeclarations.push( `background-image: url('${ safeUrl }') !important;` );
				}
			}

			const bgSize = String( deviceBackground.size || '' ).toLowerCase().trim();
			if ( VALID_BG_SIZES.includes( bgSize ) ) {
				bgDeclarations.push( `background-size: ${ bgSize } !important;` );
			}

			const bgPos = String( deviceBackground.position || '' ).toLowerCase().trim();
			if ( bgPos && ( bgPos === 'revert' || BG_POS_RE.test( bgPos ) ) ) {
				bgDeclarations.push( `background-position: ${ bgPos } !important;` );
			}

			const bgRepeat = String( deviceBackground.repeat || '' ).toLowerCase().trim();
			if ( VALID_BG_REPEATS.includes( bgRepeat ) ) {
				bgDeclarations.push( `background-repeat: ${ bgRepeat } !important;` );
			}

			if ( bgDeclarations.length > 0 ) {
				const declStr = bgDeclarations.join( ' ' );
				const isAcf = Boolean( blockName && blockName.startsWith( 'acf/' ) );
				if ( isAcf ) {
					nextRules.push( `[data-block="${ clientId }"].acf-block-component > *:not(style):not(script), [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):not(script) { ${ declStr } }` );
				} else {
					nextRules.push( `[data-block="${ clientId }"], #block-${ clientId } { ${ declStr } }` );
				}
			}
		}

		// Pro Responsive Typography rules.
		if ( deviceTypography && typeof deviceTypography === 'object' ) {
			const typoDeclarations = [];
			const rawFs = String( deviceTypography.fontSize || '' ).trim().toLowerCase();
			const fontSize = rawFs === 'revert' ? 'revert' : normalizeCssUnit( deviceTypography.fontSize );
			if ( fontSize ) {
				typoDeclarations.push( `font-size: ${ fontSize } !important;` );
			}
			if ( deviceTypography.lineHeight !== undefined && deviceTypography.lineHeight !== null && String( deviceTypography.lineHeight ).trim() !== '' ) {
				const rawLh = String( deviceTypography.lineHeight ).trim();
				if ( rawLh.toLowerCase() === 'revert' ) {
					typoDeclarations.push( 'line-height: revert !important;' );
				} else if ( /^\d+(\.\d+)?$/.test( rawLh ) && parseFloat( rawLh ) > 0 ) {
					typoDeclarations.push( `line-height: ${ rawLh } !important;` );
				} else {
					const lh = normalizeCssUnit( rawLh );
					if ( lh ) {
						typoDeclarations.push( `line-height: ${ lh } !important;` );
					}
				}
			}
			const fontWeight = String( deviceTypography.fontWeight || '' ).toLowerCase().trim();
			if ( VALID_FONT_WEIGHTS.includes( fontWeight ) ) {
				typoDeclarations.push( `font-weight: ${ fontWeight } !important;` );
			}
			const rawLs = String( deviceTypography.letterSpacing || '' ).trim().toLowerCase();
			const letterSpacing = rawLs === 'revert' ? 'revert' : normalizeCssUnit( deviceTypography.letterSpacing );
			if ( letterSpacing ) {
				typoDeclarations.push( `letter-spacing: ${ letterSpacing } !important;` );
			}
			if ( deviceTypography.color ) {
				const safeColor = sanitizeCssColor( deviceTypography.color );
				if ( safeColor ) {
					typoDeclarations.push( `color: ${ safeColor } !important;` );
				}
			}
			const textTransform = String( deviceTypography.textTransform || '' ).toLowerCase().trim();
			if ( VALID_TEXT_TRANSFORMS.includes( textTransform ) ) {
				typoDeclarations.push( `text-transform: ${ textTransform } !important;` );
			}

			if ( typoDeclarations.length > 0 ) {
				const declStr = typoDeclarations.join( ' ' );
				const isAcf = Boolean( blockName && blockName.startsWith( 'acf/' ) );
				nextRules.push( `[data-block="${ clientId }"], #block-${ clientId } { ${ declStr } }` );
				if ( isAcf ) {
					nextRules.push( `[data-block="${ clientId }"].acf-block-component > *:not(style):not(script), [data-block="${ clientId }"][data-type^="acf/"] > *:not(style):not(script) { ${ declStr } }` );
				}
			}
		}

		return nextRules;
	}
);
