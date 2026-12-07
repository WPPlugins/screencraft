import {
	__experimentalSpacingSizesControl as SpacingSizesControl,
	useSettings,
} from '@wordpress/block-editor';
import {
	__experimentalBoxControl as ExperimentalBoxControl,
	BoxControl as StableBoxControl,
	BaseControl,
	Button,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';

const BoxControl = StableBoxControl || ExperimentalBoxControl;

/**
 * Reusable SpacingControl component rendering native Gutenberg SpacingSizesControl / BoxControl.
 *
 * Defaults to 2 axial controls (Vertical & Horizontal) and expands to 4 separated controls
 * (Top, Right, Bottom, Left) when unlinked, matching WordPress Core UX.
 *
 * @param {Object}   props              Component props.
 * @param {string}   props.label        Field label (e.g., 'Padding', 'Margin').
 * @param {Object}   props.values       Spacing values object { top, right, bottom, left }.
 * @param {Function} props.onChange     Callback when values change.
 * @param {boolean}  props.disabled     Whether the control is disabled.
 * @param {boolean}  props.splitOnAxis  Whether axial mode is supported.
 * @param {Array}    props.sides        Allowed sides.
 * @param {boolean}  props.allowNegative Whether negative values are allowed (e.g. for Margin).
 * @param {Object}   props.inputProps   Additional props for inner input controls.
 * @param {Function} props.onMouseEnter Hover handler for live visualizer.
 * @param {Function} props.onMouseLeave Hover leave handler for live visualizer.
 * @return {JSX.Element}
 */
export const SpacingControl = ( {
	label,
	values = {},
	onChange,
	disabled = false,
	splitOnAxis = true,
	sides,
	allowNegative,
	inputProps,
	onMouseEnter,
	onMouseLeave,
} ) => {
	// Determine whether negative values are allowed (default to true for margin).
	const canBeNegative = typeof allowNegative === 'boolean'
		? allowNegative
		: ( typeof label === 'string' && label.toLowerCase().includes( 'margin' ) );
	const minVal = canBeNegative ? -Infinity : 0;

	// Sanitize values strictly to allowed sides if sides constraint is passed.
	// Ensure untouched sides remain undefined (never empty strings or nulls) so controls default to axial view.
	const sanitizedValues = {};
	if ( values && typeof values === 'object' ) {
		Object.keys( values ).forEach( ( side ) => {
			const val = values[ side ];
			if ( val !== undefined && val !== null && val !== '' ) {
				if ( ! Array.isArray( sides ) || sides.includes( side ) ) {
					sanitizedValues[ side ] = val;
				}
			}
		} );
	}

	// Query theme spacing sizes directly from WordPress settings.
	// In Block Themes (theme.json), settings are resolved via useSettings or stored in __experimentalFeatures.
	const [
		customSpacingSizes,
		themeSpacingSizes,
		defaultSpacingSizes,
		defaultSpacingSizesEnabled,
	] = typeof useSettings === 'function'
		? useSettings(
				'spacing.spacingSizes.custom',
				'spacing.spacingSizes.theme',
				'spacing.spacingSizes.default',
				'spacing.defaultSpacingSizes'
		  )
		: [];

	const hasHookPresets = Boolean(
		( Array.isArray( themeSpacingSizes ) && themeSpacingSizes.length > 0 ) ||
		( Array.isArray( customSpacingSizes ) && customSpacingSizes.length > 0 ) ||
		( defaultSpacingSizesEnabled !== false && Array.isArray( defaultSpacingSizes ) && defaultSpacingSizes.length > 0 )
	);

	// Fallback store check in block-editor settings
	const hasStorePresets = useSelect( ( select ) => {
		const blockEditor = select( 'core/block-editor' );
		if ( ! blockEditor || typeof blockEditor.getSettings !== 'function' ) {
			return false;
		}
		const settings = blockEditor.getSettings() || {};
		const spacing = settings?.__experimentalFeatures?.spacing || settings?.spacing || {};
		const spacingSizes = spacing?.spacingSizes;

		if ( Array.isArray( spacingSizes ) && spacingSizes.length > 0 ) {
			return true;
		}
		if ( spacingSizes && typeof spacingSizes === 'object' ) {
			const hasTheme = Array.isArray( spacingSizes.theme ) && spacingSizes.theme.length > 0;
			const hasCustom = Array.isArray( spacingSizes.custom ) && spacingSizes.custom.length > 0;
			const hasDefault = spacing.defaultSpacingSizes !== false && Array.isArray( spacingSizes.default ) && spacingSizes.default.length > 0;
			if ( hasTheme || hasCustom || hasDefault ) {
				return true;
			}
		}
		return false;
	}, [] );

	const hasSpacingPresets = hasHookPresets || hasStorePresets;
	const shouldUseSpacingSizesControl = Boolean( SpacingSizesControl && hasSpacingPresets );

	const hasValues = Boolean(
		values &&
		typeof values === 'object' &&
		Object.values( values ).some( ( v ) => v !== undefined && v !== null && v !== '' )
	);

	const handleReset = () => {
		onChange( undefined );
	};

	return (
		<div
			className="sc-spacing-control-item"
			onMouseEnter={ onMouseEnter }
			onMouseLeave={ onMouseLeave }
		>
			{ Boolean( shouldUseSpacingSizesControl && hasValues ) && (
				<Button
					variant="link"
					isDestructive
					className="sc-spacing-reset-button"
					onClick={ handleReset }
					disabled={ disabled }
				>
					{ __( 'Reset', 'screencraft' ) }
				</Button>
			) }
			{ shouldUseSpacingSizesControl ? (
				<SpacingSizesControl
					label={ label }
					values={ sanitizedValues }
					onChange={ onChange }
					sides={ sides }
					showSideInLabel={ false }
					allowReset={ true }
					disabled={ disabled }
					splitOnAxis={ splitOnAxis }
					minimumCustomValue={ minVal }
					inputProps={ {
						min: minVal,
						...inputProps,
					} }
					onMouseOver={ onMouseEnter }
					onMouseOut={ onMouseLeave }
				/>
			) : BoxControl ? (
				<BoxControl
					label={ label }
					values={ sanitizedValues }
					onChange={ onChange }
					allowReset={ true }
					disabled={ disabled }
					splitOnAxis={ splitOnAxis }
					sides={ sides }
					inputProps={ {
						min: minVal,
						...inputProps,
					} }
				/>
			) : (
				<BaseControl label={ label } className="sc-spacing-fallback">
					<p className="description">
						{ __( 'Spacing control is not supported in this WordPress version.', 'screencraft' ) }
					</p>
				</BaseControl>
			) }
		</div>
	);
};

export default SpacingControl;
