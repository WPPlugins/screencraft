import { ColorPalette, FontSizePicker, MediaUpload, MediaUploadCheck, useSettings } from '@wordpress/block-editor';
import {
	Button,
	ButtonGroup,
	SelectControl,
	ToggleControl,
	__experimentalNumberControl as ExperimentalNumberControl,
	NumberControl as StableNumberControl,
	__experimentalUnitControl as ExperimentalUnitControl,
	UnitControl as StableUnitControl,
} from '@wordpress/components';
import { addFilter } from '@wordpress/hooks';
import { __, sprintf } from '@wordpress/i18n';
import CollapsibleSection from '../components/CollapsibleSection';
import { resolveResponsiveBackground, resolveEffectiveStyles } from '../utils/breakpoints';
import './editor-live-css';

const UnitControl = StableUnitControl || ExperimentalUnitControl;
const NumberControl = StableNumberControl || ExperimentalNumberControl;

const DIRECTION_OPTIONS = [
	{
		value: 'row',
		label: __( 'Row', 'screencraft' ),
		icon: (
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M5 11h11.17l-4.58-4.59L13 5l7 7-7 7-1.41-1.41L16.17 13H5v-2z" />
			</svg>
		),
	},
	{
		value: 'row-reverse',
		label: __( 'Row Reverse', 'screencraft' ),
		icon: (
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M19 11H7.83l4.58-4.59L11 5l-7 7 7 7 1.41-1.41L7.83 13H19v-2z" />
			</svg>
		),
	},
	{
		value: 'column',
		label: __( 'Column', 'screencraft' ),
		icon: (
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M11 5v11.17l-4.59-4.58L5 13l7 7 7-7-1.41-1.41L13 16.17V5h-2z" />
			</svg>
		),
	},
	{
		value: 'column-reverse',
		label: __( 'Column Reverse', 'screencraft' ),
		icon: (
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M11 19V7.83l-4.59 4.58L5 11l7-7 7 7-1.41 1.41L13 7.83V19h-2z" />
			</svg>
		),
	},
];

const JUSTIFY_OPTIONS = [
	{ value: '', label: __( 'Default', 'screencraft' ) },
	{ value: 'flex-start', label: __( 'Start (flex-start)', 'screencraft' ) },
	{ value: 'center', label: __( 'Center', 'screencraft' ) },
	{ value: 'flex-end', label: __( 'End (flex-end)', 'screencraft' ) },
	{ value: 'space-between', label: __( 'Space Between', 'screencraft' ) },
	{ value: 'space-around', label: __( 'Space Around', 'screencraft' ) },
	{ value: 'space-evenly', label: __( 'Space Evenly', 'screencraft' ) },
];

const ALIGN_OPTIONS = [
	{ value: 'flex-start', label: __( 'Start', 'screencraft' ) },
	{ value: 'center', label: __( 'Center', 'screencraft' ) },
	{ value: 'flex-end', label: __( 'End', 'screencraft' ) },
	{ value: 'stretch', label: __( 'Stretch', 'screencraft' ) },
];

const WRAP_OPTIONS = [
	{ value: 'nowrap', label: __( 'No Wrap', 'screencraft' ) },
	{ value: 'wrap', label: __( 'Wrap', 'screencraft' ) },
];

const BG_SIZE_OPTIONS = [
	{ value: 'cover', label: __( 'Cover', 'screencraft' ) },
	{ value: 'contain', label: __( 'Contain', 'screencraft' ) },
	{ value: 'auto', label: __( 'Auto', 'screencraft' ) },
];

const BG_POSITION_OPTIONS = [
	{ value: '', label: __( 'Default', 'screencraft' ) },
	{ value: 'center center', label: __( 'Center Center', 'screencraft' ) },
	{ value: 'top center', label: __( 'Top Center', 'screencraft' ) },
	{ value: 'bottom center', label: __( 'Bottom Center', 'screencraft' ) },
	{ value: 'left center', label: __( 'Left Center', 'screencraft' ) },
	{ value: 'right center', label: __( 'Right Center', 'screencraft' ) },
	{ value: 'top left', label: __( 'Top Left', 'screencraft' ) },
	{ value: 'top right', label: __( 'Top Right', 'screencraft' ) },
	{ value: 'bottom left', label: __( 'Bottom Left', 'screencraft' ) },
	{ value: 'bottom right', label: __( 'Bottom Right', 'screencraft' ) },
];

const BG_REPEAT_OPTIONS = [
	{ value: '', label: __( 'Default', 'screencraft' ) },
	{ value: 'no-repeat', label: __( 'No Repeat', 'screencraft' ) },
	{ value: 'repeat', label: __( 'Repeat', 'screencraft' ) },
	{ value: 'repeat-x', label: __( 'Repeat X', 'screencraft' ) },
	{ value: 'repeat-y', label: __( 'Repeat Y', 'screencraft' ) },
];

const FONT_WEIGHT_OPTIONS = [
	{ value: '', label: __( 'Default', 'screencraft' ) },
	{ value: '300', label: __( '300 Light', 'screencraft' ) },
	{ value: '400', label: __( '400 Regular', 'screencraft' ) },
	{ value: '500', label: __( '500 Medium', 'screencraft' ) },
	{ value: '600', label: __( '600 Semi Bold', 'screencraft' ) },
	{ value: '700', label: __( '700 Bold', 'screencraft' ) },
	{ value: '800', label: __( '800 Extra Bold', 'screencraft' ) },
	{ value: '900', label: __( '900 Black', 'screencraft' ) },
];

const TEXT_TRANSFORM_OPTIONS = [
	{ value: 'uppercase', label: 'AA', title: __( 'Uppercase', 'screencraft' ) },
	{ value: 'lowercase', label: 'aa', title: __( 'Lowercase', 'screencraft' ) },
	{ value: 'capitalize', label: 'Aa', title: __( 'Capitalize', 'screencraft' ) },
];

/**
 * Pro Inspector section for Gutenberg (Responsive Typography, Layout, Background & Role Lock).
 *
 * @param {Object}   props                         Component props.
 * @param {boolean}  props.isAdmin                 Whether current user can manage options.
 * @param {Object}   props.scResponsive            Current scResponsive attribute object.
 * @param {Function} props.updateResponsiveSection Callback to update a section in scResponsive.
 * @param {string}   props.currentDevice           Currently active device ID.
 * @param {string}   props.deviceLabel             Human-readable label for currentDevice.
 * @param {string}   props.blockId                 Block clientId.
 * @param {boolean}  props.isLocked                Whether controls are locked for current user via Role Lock.
 * @return {JSX.Element}
 */
export const ProInspectorSection = ( {
	isAdmin = false,
	scResponsive,
	updateResponsiveSection,
	currentDevice,
	deviceLabel,
	blockId = '',
	isLocked = false,
} ) => {
	const roleLock = Boolean( scResponsive.roleLock );
	const layoutAll = scResponsive.layout || {};
	const deviceLayout = layoutAll[ currentDevice ] || {};
	const backgroundAll = scResponsive.background || {};
	const deviceBg = backgroundAll[ currentDevice ] || {};
	const typographyAll = scResponsive.typography || {};
	const deviceTypo = typographyAll[ currentDevice ] || {};
	const [ themeColors, themeFontSizes ] = useSettings( 'color.palette', 'typography.fontSizes' );

	const hasDeviceObjValues = ( devObj ) =>
		Boolean(
			devObj &&
				typeof devObj === 'object' &&
				Object.values( devObj ).some( ( v ) => v !== undefined && v !== null && String( v ).trim() !== '' )
		);

	const hasLayoutSettings = hasDeviceObjValues( layoutAll[ currentDevice ] );

	const hasTypographySettings = hasDeviceObjValues( typographyAll[ currentDevice ] );

	const hasBackgroundSettings = hasDeviceObjValues( backgroundAll[ currentDevice ] );

	// Resolve inherited typography from parent breakpoints (excluding currentDevice)
	// so clearing a property on a child breakpoint can explicitly revert to theme default.
	const inheritedTypo =
		resolveEffectiveStyles(
			{ typography: { ...typographyAll, [ currentDevice ]: undefined } },
			currentDevice
		).typography || {};

	const updateTypoProp = ( prop, value ) => {
		const nextDeviceTypo = { ...deviceTypo };
		const isClearing = value === undefined || value === null || String( value ).trim() === '';
		const hasParent = Boolean( inheritedTypo[ prop ] && inheritedTypo[ prop ] !== 'revert' );

		if ( isClearing ) {
			if ( hasParent ) {
				nextDeviceTypo[ prop ] = 'revert';
			} else {
				delete nextDeviceTypo[ prop ];
			}
		} else {
			nextDeviceTypo[ prop ] = value;
		}

		const nextTypography = { ...typographyAll };
		if ( Object.keys( nextDeviceTypo ).length > 0 ) {
			nextTypography[ currentDevice ] = nextDeviceTypo;
		} else {
			delete nextTypography[ currentDevice ];
		}

		updateResponsiveSection(
			'typography',
			Object.keys( nextTypography ).length > 0 ? nextTypography : undefined
		);
	};

	const hasAnyBgImage = Object.values( backgroundAll ).some(
		( devObj ) => devObj && typeof devObj === 'object' && Boolean( devObj.imageUrl ) && devObj.imageUrl !== 'none'
	);

	const inheritedBgOnly = resolveResponsiveBackground(
		{ ...backgroundAll, [ currentDevice ]: undefined },
		currentDevice
	).effectiveBg;

	const updateBackgroundProps = ( patch ) => {
		const nextDeviceBg = { ...deviceBg };
		const revertableBgKeys = [ 'color', 'size', 'position', 'repeat' ];
		Object.entries( patch ).forEach( ( [ k, v ] ) => {
			const isClearing = v === undefined || v === null || String( v ).trim() === '';
			if ( isClearing ) {
				if (
					revertableBgKeys.includes( k ) &&
					inheritedBgOnly[ k ] !== undefined &&
					inheritedBgOnly[ k ] !== null &&
					String( inheritedBgOnly[ k ] ).trim() !== '' &&
					inheritedBgOnly[ k ] !== 'revert'
				) {
					nextDeviceBg[ k ] = 'revert';
				} else {
					delete nextDeviceBg[ k ];
				}
			} else {
				nextDeviceBg[ k ] = v;
			}
		} );

		const nextBackground = { ...backgroundAll };
		if ( Object.keys( nextDeviceBg ).length > 0 ) {
			nextBackground[ currentDevice ] = nextDeviceBg;
		} else {
			delete nextBackground[ currentDevice ];
		}

		updateResponsiveSection(
			'background',
			Object.keys( nextBackground ).length > 0 ? nextBackground : undefined
		);
	};

	const inheritedLayout =
		resolveEffectiveStyles(
			{ layout: { ...layoutAll, [ currentDevice ]: undefined } },
			currentDevice
		).layout || {};

	const updateLayoutProp = ( propKey, propValue ) => {
		const nextDeviceLayout = { ...deviceLayout };
		const isClearing = propValue === undefined || propValue === null || String( propValue ).trim() === '';
		const hasParent = Boolean(
			inheritedLayout[ propKey ] !== undefined &&
			inheritedLayout[ propKey ] !== null &&
			String( inheritedLayout[ propKey ] ).trim() !== '' &&
			inheritedLayout[ propKey ] !== 'revert'
		);

		if ( isClearing ) {
			if ( hasParent ) {
				nextDeviceLayout[ propKey ] = 'revert';
			} else {
				delete nextDeviceLayout[ propKey ];
			}
		} else {
			nextDeviceLayout[ propKey ] = propValue;
		}

		const nextLayout = { ...layoutAll };
		if ( Object.keys( nextDeviceLayout ).length > 0 ) {
			nextLayout[ currentDevice ] = nextDeviceLayout;
		} else {
			delete nextLayout[ currentDevice ];
		}

		updateResponsiveSection(
			'layout',
			Object.keys( nextLayout ).length > 0 ? nextLayout : undefined
		);
	};

	const renderLayoutControls = () => {
		const effectiveLayout = resolveEffectiveStyles( scResponsive, currentDevice ).layout || {};
		const displayLayoutVal = ( prop ) => ( effectiveLayout[ prop ] === 'revert' ? '' : ( effectiveLayout[ prop ] ?? '' ) );
		return (
			<div className="sc-layout-controls-body">
				<div className="sc-layout-control-row">
					<span className="sc-layout-sublabel">{ __( 'Direction', 'screencraft' ) }</span>
					<ButtonGroup
						className="sc-layout-btn-group sc-layout-direction-group"
						aria-label={ __( 'Direction', 'screencraft' ) }
					>
						{ DIRECTION_OPTIONS.map( ( opt ) => {
							const isActive = displayLayoutVal( 'direction' ) === opt.value;
							return (
								<Button
									key={ opt.value }
									icon={ opt.icon }
									label={ opt.label }
									showTooltip={ true }
									isPressed={ isActive }
									variant={ isActive ? 'primary' : 'secondary' }
									className={ `sc-layout-btn ${ isActive ? 'is-active' : '' }` }
									disabled={ isLocked }
									onClick={ () => updateLayoutProp( 'direction', isActive ? undefined : opt.value ) }
								/>
							);
						} ) }
					</ButtonGroup>
				</div>

				<div className="sc-layout-control-row">
					<span className="sc-layout-sublabel">{ __( 'Wrap', 'screencraft' ) }</span>
					<ButtonGroup className="sc-layout-btn-group">
						{ WRAP_OPTIONS.map( ( opt ) => {
							const isActive = displayLayoutVal( 'wrap' ) === opt.value;
							return (
								<Button
									key={ opt.value }
									isPressed={ isActive }
									variant={ isActive ? 'primary' : 'secondary' }
									className={ `sc-layout-btn ${ isActive ? 'is-active' : '' }` }
									disabled={ isLocked }
									onClick={ () => updateLayoutProp( 'wrap', isActive ? undefined : opt.value ) }
								>
									{ opt.label }
								</Button>
							);
						} ) }
					</ButtonGroup>
				</div>

				<div className="sc-layout-control-row">
					<SelectControl
						label={ __( 'Justify Content', 'screencraft' ) }
						value={ displayLayoutVal( 'justify' ) }
						options={ JUSTIFY_OPTIONS }
						disabled={ isLocked }
						onChange={ ( val ) => updateLayoutProp( 'justify', val || undefined ) }
						__nextHasNoMarginBottom
					/>
				</div>

				<div className="sc-layout-control-row">
					<span className="sc-layout-sublabel">{ __( 'Align Items', 'screencraft' ) }</span>
					<ButtonGroup className="sc-layout-btn-group">
						{ ALIGN_OPTIONS.map( ( opt ) => {
							const isActive = displayLayoutVal( 'align' ) === opt.value;
							return (
								<Button
									key={ opt.value }
									isPressed={ isActive }
									variant={ isActive ? 'primary' : 'secondary' }
									className={ `sc-layout-btn ${ isActive ? 'is-active' : '' }` }
									disabled={ isLocked }
									onClick={ () => updateLayoutProp( 'align', isActive ? undefined : opt.value ) }
								>
									{ opt.label }
								</Button>
							);
						} ) }
					</ButtonGroup>
				</div>

				<div className="sc-layout-two-col">
					<div className="sc-layout-col">
						{ UnitControl ? (
							<UnitControl
								label={ __( 'Gap', 'screencraft' ) }
								value={ displayLayoutVal( 'gap' ) }
								disabled={ isLocked }
								onChange={ ( val ) => updateLayoutProp( 'gap', val ) }
								size="__unstable-large"
							/>
						) : (
							<label className="sc-layout-fallback-label">
								<span>{ __( 'Gap', 'screencraft' ) }</span>
								<input
									type="text"
									value={ displayLayoutVal( 'gap' ) }
									disabled={ isLocked }
									placeholder="16px"
									onChange={ ( e ) => updateLayoutProp( 'gap', e.target.value ) }
								/>
							</label>
						) }
					</div>
					<div className="sc-layout-col">
						{ NumberControl ? (
							<NumberControl
								label={ __( 'Order', 'screencraft' ) }
								value={ displayLayoutVal( 'order' ) }
								disabled={ isLocked }
								onChange={ ( val ) => updateLayoutProp( 'order', val === '' ? undefined : val ) }
								placeholder="0"
								step={ 1 }
								size="__unstable-large"
							/>
						) : (
							<label className="sc-layout-fallback-label">
								<span>{ __( 'Order', 'screencraft' ) }</span>
								<input
									type="number"
									value={ displayLayoutVal( 'order' ) }
									disabled={ isLocked }
								placeholder="0"
								onChange={ ( e ) => updateLayoutProp( 'order', e.target.value ) }
							/>
						</label>
					) }
				</div>
			</div>
		</div>
		);
	};

	const renderBackgroundControls = () => {
		const activeDeviceLabel = deviceLabel || ( currentDevice.charAt( 0 ).toUpperCase() + currentDevice.slice( 1 ) );
		const { localBg, inheritedBg, inheritedFromBp, effectiveBg } = resolveResponsiveBackground( backgroundAll, currentDevice );
		const displayBgVal = ( prop ) => ( effectiveBg[ prop ] === 'revert' ? '' : ( effectiveBg[ prop ] ?? '' ) );
		const hasLocalImage = Boolean( localBg.imageUrl ) && localBg.imageUrl !== 'none';
		const isExplicitNone = localBg.imageUrl === 'none';
		const hasInheritedImage = ! hasLocalImage && ! isExplicitNone && Boolean( inheritedBg?.imageUrl );
		const parentLabel = inheritedFromBp?.label || ( inheritedFromBp?.id || 'Desktop' );

		return (
			<div className="sc-bg-controls-body">
				<div className={ `sc-layout-control-row sc-bg-color-row ${ isLocked ? 'is-disabled' : '' }` }>
					<span className="sc-layout-sublabel">{ __( 'Background Color', 'screencraft' ) }</span>
					<ColorPalette
						colors={ Array.isArray( themeColors ) ? themeColors : [] }
						value={ displayBgVal( 'color' ) || undefined }
						enableAlpha={ true }
						clearable={ true }
						onChange={ ( val ) => {
							if ( ! isLocked ) {
								updateBackgroundProps( { color: val || undefined } );
							}
						} }
					/>
				</div>

				{ hasLocalImage ? (
					<div className="sc-bg-preview-card">
						<img src={ localBg.imageUrl } alt="" className="sc-bg-thumb" />
						<div className="sc-bg-actions">
							{ ! isLocked ? (
								<MediaUploadCheck>
									<MediaUpload
										onSelect={ ( media ) =>
											updateBackgroundProps( {
												imageUrl: media?.url || undefined,
												imageId: media?.id || undefined,
											} )
										}
										allowedTypes={ [ 'image' ] }
										value={ localBg.imageId || undefined }
										render={ ( { open } ) => (
											<Button variant="secondary" isSmall onClick={ open }>
												{ __( 'Replace', 'screencraft' ) }
											</Button>
										) }
									/>
								</MediaUploadCheck>
							) : (
								<Button variant="secondary" isSmall disabled>
									{ __( 'Replace', 'screencraft' ) }
								</Button>
							) }
							<Button
								variant="link"
								isDestructive
								isSmall
								disabled={ isLocked }
								onClick={ () =>
									updateBackgroundProps( {
										imageUrl: undefined,
										imageId: undefined,
										size: undefined,
										position: undefined,
										repeat: undefined,
									} )
								}
							>
								{ __( 'Remove', 'screencraft' ) }
							</Button>
						</div>
					</div>
				) : isExplicitNone ? (
					<div className="sc-bg-disabled-card">
						<span className="sc-bg-status-badge is-disabled">
							{ sprintf(
								/* translators: %s: current breakpoint label. */
								__( 'Disabled on %s', 'screencraft' ),
								activeDeviceLabel
							) }
						</span>
						<div className="sc-bg-actions">
							{ ! isLocked && (
								<MediaUploadCheck>
									<MediaUpload
										onSelect={ ( media ) =>
											updateBackgroundProps( {
												imageUrl: media?.url || undefined,
												imageId: media?.id || undefined,
											} )
										}
										allowedTypes={ [ 'image' ] }
										render={ ( { open } ) => (
											<Button variant="secondary" isSmall onClick={ open }>
												{ __( 'Select Image', 'screencraft' ) }
											</Button>
										) }
									/>
								</MediaUploadCheck>
							) }
							<Button
								variant="link"
								isSmall
								disabled={ isLocked }
								onClick={ () => updateBackgroundProps( { imageUrl: undefined, imageId: undefined } ) }
							>
								{ __( 'Restore Inherited', 'screencraft' ) }
							</Button>
						</div>
					</div>
				) : hasInheritedImage ? (
					<div className="sc-bg-preview-card is-inherited">
						<span className="sc-bg-status-badge is-inherited">
							{ sprintf(
								/* translators: %s: parent breakpoint label. */
								__( 'Inherited from %s', 'screencraft' ),
								parentLabel
							) }
						</span>
						<img src={ inheritedBg.imageUrl } alt="" className="sc-bg-thumb is-inherited" />
						<div className="sc-bg-actions">
							{ ! isLocked ? (
								<MediaUploadCheck>
									<MediaUpload
										onSelect={ ( media ) =>
											updateBackgroundProps( {
												imageUrl: media?.url || undefined,
												imageId: media?.id || undefined,
											} )
										}
										allowedTypes={ [ 'image' ] }
										render={ ( { open } ) => (
											<Button variant="secondary" isSmall onClick={ open }>
												{ sprintf(
													/* translators: %s: current breakpoint label. */
													__( 'Replace for %s', 'screencraft' ),
													activeDeviceLabel
												) }
											</Button>
										) }
									/>
								</MediaUploadCheck>
							) : (
								<Button variant="secondary" isSmall disabled>
									{ sprintf(
										/* translators: %s: current breakpoint label. */
										__( 'Replace for %s', 'screencraft' ),
										activeDeviceLabel
									) }
								</Button>
							) }
							<Button
								variant="link"
								isDestructive
								isSmall
								disabled={ isLocked }
								onClick={ () =>
									updateBackgroundProps( {
										imageUrl: 'none',
										imageId: undefined,
										size: undefined,
										position: undefined,
										repeat: undefined,
									} )
								}
							>
								{ sprintf(
									/* translators: %s: current breakpoint label. */
									__( 'Disable on %s', 'screencraft' ),
									activeDeviceLabel
								) }
							</Button>
						</div>
					</div>
				) : (
					<div className="sc-bg-upload-row">
						{ ! isLocked ? (
							<MediaUploadCheck>
								<MediaUpload
									onSelect={ ( media ) =>
										updateBackgroundProps( {
											imageUrl: media?.url || undefined,
											imageId: media?.id || undefined,
										} )
									}
									allowedTypes={ [ 'image' ] }
									value={ localBg.imageId || undefined }
									render={ ( { open } ) => (
										<Button
											variant="secondary"
											className="sc-bg-select-btn"
											onClick={ open }
										>
											{ __( 'Select Background Image', 'screencraft' ) }
										</Button>
									) }
								/>
							</MediaUploadCheck>
						) : (
							<Button variant="secondary" className="sc-bg-select-btn" disabled>
								{ __( 'Select Background Image', 'screencraft' ) }
							</Button>
						) }
					</div>
				) }

				{ ( hasLocalImage || hasInheritedImage ) && ! isExplicitNone && (
					<>
						<div className="sc-layout-control-row">
							<span className="sc-layout-sublabel">{ __( 'Background Size', 'screencraft' ) }</span>
							<ButtonGroup className="sc-layout-btn-group">
								{ BG_SIZE_OPTIONS.map( ( opt ) => {
									const isActive = displayBgVal( 'size' ) === opt.value;
									return (
										<Button
											key={ opt.value }
											isPressed={ isActive }
											variant={ isActive ? 'primary' : 'secondary' }
											className={ `sc-layout-btn ${ isActive ? 'is-active' : '' }` }
											disabled={ isLocked }
											onClick={ () =>
												updateBackgroundProps( { size: isActive ? undefined : opt.value } )
											}
										>
											{ opt.label }
										</Button>
									);
								} ) }
							</ButtonGroup>
						</div>

						<div className="sc-layout-control-row">
							<SelectControl
								label={ __( 'Background Position', 'screencraft' ) }
								value={ displayBgVal( 'position' ) }
								options={ BG_POSITION_OPTIONS }
								disabled={ isLocked }
								onChange={ ( val ) => updateBackgroundProps( { position: val || undefined } ) }
								__nextHasNoMarginBottom
							/>
						</div>

						<div className="sc-layout-control-row">
							<SelectControl
								label={ __( 'Background Repeat', 'screencraft' ) }
								value={ displayBgVal( 'repeat' ) }
								options={ BG_REPEAT_OPTIONS }
								disabled={ isLocked }
								onChange={ ( val ) => updateBackgroundProps( { repeat: val || undefined } ) }
								__nextHasNoMarginBottom
							/>
						</div>
					</>
				) }
			</div>
		);
	};

	const renderTypographyControls = () => {
		const effectiveTypo = resolveEffectiveStyles( scResponsive, currentDevice ).typography || {};
		const displayVal = ( prop ) => ( effectiveTypo[ prop ] === 'revert' ? '' : ( effectiveTypo[ prop ] ?? '' ) );
		const activeTransform = displayVal( 'textTransform' );
		return (
			<div className="sc-typo-controls-body">
				<div
					className="sc-layout-control-group sc-typo-fontsize-wrap"
					onClickCapture={ ( e ) => {
						if ( isLocked || ! displayVal( 'fontSize' ) ) {
							return;
						}
						const activeOpt = e.target?.closest?.(
							'[role="radio"][aria-checked="true"], .components-toggle-group-control-option-base[aria-checked="true"]'
						);
						if ( activeOpt ) {
							e.preventDefault();
							e.stopPropagation();
							updateTypoProp( 'fontSize', '' );
						}
					} }
				>
					<FontSizePicker
						fontSizes={ Array.isArray( themeFontSizes ) ? themeFontSizes : [] }
						value={ displayVal( 'fontSize' ) || undefined }
						onChange={ ( val ) => updateTypoProp( 'fontSize', val || '' ) }
						withSlider
						disabled={ isLocked }
						__next40pxDefaultSize
					/>
				</div>

				<div className="sc-layout-two-col">
					<div>
						{ UnitControl ? (
							<UnitControl
								label={ __( 'Line Height', 'screencraft' ) }
								value={ displayVal( 'lineHeight' ) }
								onChange={ ( val ) => updateTypoProp( 'lineHeight', val ) }
								units={ [
									{ value: '', label: '—' },
									{ value: 'em', label: 'em' },
									{ value: 'px', label: 'px' },
									{ value: 'rem', label: 'rem' },
								] }
								placeholder="1.5"
								disabled={ isLocked }
								__next40pxDefaultSize
							/>
						) : (
							<label className="sc-layout-fallback-label">
								<span>{ __( 'Line Height', 'screencraft' ) }</span>
								<input
									type="text"
									value={ displayVal( 'lineHeight' ) }
									onChange={ ( e ) => updateTypoProp( 'lineHeight', e.target.value ) }
									placeholder="1.5"
									disabled={ isLocked }
								/>
							</label>
						) }
					</div>
					<div>
						<SelectControl
							label={ __( 'Font Weight', 'screencraft' ) }
							value={ displayVal( 'fontWeight' ) }
							options={ FONT_WEIGHT_OPTIONS }
							onChange={ ( val ) => updateTypoProp( 'fontWeight', val ) }
							disabled={ isLocked }
							__next40pxDefaultSize
							__nextHasNoMarginBottom
						/>
					</div>
				</div>

				<div className="sc-layout-two-col">
					<div>
						{ UnitControl ? (
							<UnitControl
								label={ __( 'Letter Spacing', 'screencraft' ) }
								value={ displayVal( 'letterSpacing' ) }
								onChange={ ( val ) => updateTypoProp( 'letterSpacing', val ) }
								units={ [
									{ value: 'px', label: 'px' },
									{ value: 'em', label: 'em' },
									{ value: 'rem', label: 'rem' },
								] }
								disabled={ isLocked }
								__next40pxDefaultSize
							/>
						) : (
							<label className="sc-layout-fallback-label">
								<span>{ __( 'Letter Spacing', 'screencraft' ) }</span>
								<input
									type="text"
									value={ displayVal( 'letterSpacing' ) }
									onChange={ ( e ) => updateTypoProp( 'letterSpacing', e.target.value ) }
									placeholder="0px"
									disabled={ isLocked }
								/>
							</label>
						) }
					</div>
					<div className="sc-layout-control-group">
						<span className="sc-control-sublabel">{ __( 'Text Transform', 'screencraft' ) }</span>
						<ButtonGroup className="sc-layout-btn-group sc-typo-transform-group">
							{ TEXT_TRANSFORM_OPTIONS.map( ( opt ) => {
								const isSelected = activeTransform === opt.value;
								return (
									<Button
										key={ opt.value }
										variant={ isSelected ? 'primary' : 'secondary' }
										isPressed={ isSelected }
										disabled={ isLocked }
										label={ opt.title }
										title={ opt.title }
										aria-label={ opt.title }
										onClick={ () => updateTypoProp( 'textTransform', isSelected ? '' : opt.value ) }
										className="sc-layout-icon-btn"
									>
										{ opt.label }
									</Button>
								);
							} ) }
						</ButtonGroup>
					</div>
				</div>

				<div className="sc-layout-control-group">
					<span className="sc-control-sublabel">{ __( 'Text Color', 'screencraft' ) }</span>
					<ColorPalette
						colors={ Array.isArray( themeColors ) ? themeColors : [] }
						value={ displayVal( 'color' ) }
						onChange={ ( val ) => updateTypoProp( 'color', val || '' ) }
						enableAlpha={ true }
						clearable={ true }
					/>
				</div>
			</div>
		);
	};

	return (
		<div className="sc-pro-features-panel">
			<CollapsibleSection
				title={ __( 'Responsive Typography', 'screencraft' ) }
				hasSettings={ hasTypographySettings }
				defaultOpen={ false }
				blockId={ blockId }
				className="sc-typography-section"
			>
				{ renderTypographyControls() }
			</CollapsibleSection>

			<CollapsibleSection
				title={ __( 'Responsive Layout', 'screencraft' ) }
				hasSettings={ hasLayoutSettings }
				defaultOpen={ false }
				blockId={ blockId }
				className="sc-layout-section"
			>
				{ renderLayoutControls() }
			</CollapsibleSection>

			<CollapsibleSection
				title={ __( 'Responsive Background', 'screencraft' ) }
				hasSettings={ hasBackgroundSettings }
				defaultOpen={ false }
				blockId={ blockId }
				className="sc-background-section"
			>
				{ renderBackgroundControls() }
			</CollapsibleSection>

			{ isAdmin ? (
				<div className="sc-role-lock-section">
					<ToggleControl
						label={
							<>
								{ __( 'Lock responsive settings', 'screencraft' ) }{ ' ' }
								<br />
								<span>{ __( '(Admin only)', 'screencraft' ) }</span>
							</>
						}
						help={ __( 'Prevent non-admin editors from modifying responsive settings on this block.', 'screencraft' ) }
						checked={ roleLock }
						disabled={ isLocked }
						onChange={ ( val ) => updateResponsiveSection( 'roleLock', val ) }
					/>
				</div>
			) : null }
		</div>
	);
};

addFilter(
	'screencraft.proInspectorSection',
	'screencraft/pro-inspector',
	( _content, proProps ) => <ProInspectorSection { ...proProps } />
);

export default ProInspectorSection;
