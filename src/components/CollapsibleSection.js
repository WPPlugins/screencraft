import { useEffect, useState } from '@wordpress/element';

const CHEVRON_ICON = (
	<svg
		viewBox="0 0 24 24"
		width="18"
		height="18"
		aria-hidden="true"
		focusable="false"
		className="sc-accordion-chevron"
	>
		<path d="M17.5 11.6L12 16l-5.5-4.4.9-1.2L12 14l4.5-3.6 1 1.2z" />
	</svg>
);

/**
 * Lightweight collapsible accordion section for ScreenCraft sidebar sub-panels.
 *
 * @param {Object}  props                   Component props.
 * @param {string}  props.title             Section heading text.
 * @param {JSX.Element} [props.badge]       Optional inline badge (e.g. PRO + lock).
 * @param {string}  [props.deviceLabel]     Active device label shown in the right tag.
 * @param {boolean} [props.hasSettings]     Whether any settings exist inside this section.
 * @param {boolean} [props.defaultOpen]     Whether section starts expanded by default.
 * @param {string}  [props.blockId]         Selected block clientId to re-evaluate auto-open on block switch.
 * @param {string}  [props.className]       Extra wrapper class name.
 * @param {JSX.Element} props.children      Section body content.
 * @return {JSX.Element}
 */
export const CollapsibleSection = ( {
	title,
	badge = null,
	hasSettings = false,
	defaultOpen = false,
	blockId = '',
	className = '',
	children,
} ) => {
	const [ isOpen, setIsOpen ] = useState( Boolean( defaultOpen || hasSettings ) );

	// Auto-expand when switching to a block or breakpoint that has settings in this section.
	useEffect( () => {
		setIsOpen( Boolean( defaultOpen || hasSettings ) );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ blockId ] );

	useEffect( () => {
		if ( hasSettings ) {
			setIsOpen( true );
		}
	}, [ hasSettings ] );

	useEffect( () => {
		if ( hasSettings ) {
			setIsOpen( true );
		}
	}, [ hasSettings ] );

	return (
		<div className={ `sc-collapsible-section ${ isOpen ? 'is-open' : 'is-collapsed' } ${ className }`.trim() }>
			<button
				type="button"
				className="sc-accordion-header"
				aria-expanded={ isOpen }
				onClick={ () => setIsOpen( ( prev ) => ! prev ) }
			>
				<span className="sc-accordion-title-wrap">
					<span className="sc-section-label">{ title }</span>
					{ badge }
					{ hasSettings && (
						<span
							className="sc-section-active-dot"
							aria-hidden="true"
							title="Active settings in this section"
						/>
					) }
				</span>
				<span className="sc-accordion-meta">
					{ CHEVRON_ICON }
				</span>
			</button>

			{ isOpen && <div className="sc-accordion-body">{ children }</div> }
		</div>
	);
};

export default CollapsibleSection;
