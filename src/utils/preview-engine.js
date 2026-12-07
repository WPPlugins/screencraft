/**
 * Preview Engine for custom breakpoint canvas widths.
 *
 * Injects dynamic CSS rules and transitions to override Gutenberg's default 360px/780px
 * dimensions with the exact pixel width of the active breakpoint.
 */

import { getBreakpoints } from './breakpoints';

const STYLE_TAG_ID = 'sc-editor-preview-engine-style';

/**
 * Apply custom canvas width for the selected breakpoint.
 *
 * @param {Object} breakpoint Breakpoint object with id, width, max, min.
 */
export function applyEditorCanvasWidth( breakpoint ) {
	let styleTag = document.getElementById( STYLE_TAG_ID );

	if ( ! styleTag ) {
		styleTag = document.createElement( 'style' );
		styleTag.id = STYLE_TAG_ID;
		document.head.appendChild( styleTag );
	}

	const allBreakpoints = getBreakpoints();
	const desktopBp = allBreakpoints.find( ( bp ) => bp.id === 'desktop' );
	const desktopWidth = desktopBp ? Number( desktopBp.width || desktopBp.min || 1025 ) : 1025;
	const largerBps = allBreakpoints.filter(
		( bp ) => bp.id !== 'desktop' && Number( bp.width || bp.max || bp.min || 0 ) > desktopWidth
	);

	// Always ensure smooth CSS transitions for editor containers.
	const transitionRule = `
		.edit-post-visual-editor iframe[name="editor-canvas"],
		.editor-visual-editor iframe[name="editor-canvas"],
		.block-editor-iframe__scale-container,
		.editor-visual-editor__post-title-wrapper,
		.editor-styles-wrapper {
			transition: width 0.25s ease, max-width 0.25s ease !important;
		}
	`;

	const isDefaultFullDesktop = ( ! breakpoint || breakpoint.id === 'desktop' ) && largerBps.length === 0;
	const isLargestCustom = breakpoint && largerBps.length > 0 && breakpoint.id === largerBps[ 0 ].id;

	if ( isDefaultFullDesktop || isLargestCustom ) {
		styleTag.innerHTML = `
			${ transitionRule }
			.edit-post-visual-editor iframe[name="editor-canvas"],
			.editor-visual-editor iframe[name="editor-canvas"],
			.is-desktop-preview iframe[name="editor-canvas"],
			.is-desktop-preview .block-editor-iframe__scale-container,
			.block-editor-iframe__scale-container {
				width: 100% !important;
				max-width: none !important;
				height: 100% !important;
			}
		`;
		return;
	}

	let width;
	if ( ! breakpoint || breakpoint.id === 'desktop' ) {
		// Larger breakpoints exist: constrain base Desktop to a clean representative width
		// narrower than the next larger breakpoint (1280px or nextLarger - 1px).
		const nextLargerWidth = Number( largerBps[ largerBps.length - 1 ].width || 1440 );
		width = Math.min( 1280, Math.max( desktopWidth, nextLargerWidth - 1 ) );
	} else {
		width = breakpoint.width || breakpoint.max || breakpoint.min || ( breakpoint.id === 'tablet' ? 1024 : 768 );
	}

	styleTag.innerHTML = `
		${ transitionRule }

		/* Force exact pixel width & consistent full viewport height across all non-desktop breakpoints */
		.is-desktop-preview iframe[name="editor-canvas"],
		.edit-post-visual-editor iframe[name="editor-canvas"],
		.editor-visual-editor iframe[name="editor-canvas"],
		.is-tablet-preview iframe[name="editor-canvas"],
		.is-mobile-preview iframe[name="editor-canvas"],
		.is-${ breakpoint.id }-preview iframe[name="editor-canvas"],
		.is-desktop-preview .block-editor-iframe__scale-container,
		.block-editor-iframe__scale-container,
		.is-tablet-preview .block-editor-iframe__scale-container,
		.is-mobile-preview .block-editor-iframe__scale-container {
			width: ${ width }px !important;
			max-width: 100% !important;
			height: 100% !important;
			max-height: none !important;
			margin: 0 auto !important;
			box-sizing: border-box !important;
		}

		.editor-visual-editor__post-title-wrapper {
			width: ${ width }px !important;
			max-width: 100% !important;
			margin: 0 auto !important;
		}

		/* Non-iframed fallback container support */
		.editor-visual-editor:not(:has(iframe)),
		.is-tablet-preview .editor-visual-editor:not(:has(iframe)),
		.is-mobile-preview .editor-visual-editor:not(:has(iframe)),
		.is-${ breakpoint.id }-preview .editor-visual-editor:not(:has(iframe)) {
			width: ${ width }px !important;
			max-width: 100% !important;
			margin-left: auto !important;
			margin-right: auto !important;
		}
	`;
}
