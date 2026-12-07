import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorControls, BlockControls } from '@wordpress/block-editor';
import {
	PanelBody,
	ToggleControl,
	Notice,
	Button,
	ButtonGroup,
	ToolbarGroup,
	ToolbarButton,
} from '@wordpress/components';
import { useState, useEffect } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
import { __, sprintf } from '@wordpress/i18n';
import { addFilter, applyFilters } from '@wordpress/hooks';
import DeviceSelector from '../components/DeviceSelector';
import SpacingControl from '../components/SpacingControl';
import CollapsibleSection from '../components/CollapsibleSection';
import { EXCLUDED_BLOCKS } from '../utils/constants';
import { getBreakpoints, getBreakpointRangeLabel, resolveEffectiveStyles } from '../utils/breakpoints';
import {
	updateBlockLiveSpacing,
	removeBlockLiveSpacing,
	setSpacingVisualizer,
} from '../utils/editor-live-styles';

const hiddenIcon = (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 24 24"
		width="24"
		height="24"
		aria-hidden="true"
		focusable="false"
	>
		<path d="M19.35 10.04C18.67 6.59 15.64 4 12 4c-1.48 0-2.85.43-4.01 1.17l1.46 1.46C10.21 6.23 11.08 6 12 6c3.04 0 5.6 2.06 6.32 5 .37 1.51-.01 2.97-.83 4.13l1.43 1.43c1.23-1.63 1.95-3.67 1.95-5.87 0-.23-.02-.45-.04-.69zM3.41 1.86L2 3.27l3.29 3.29c-1.85 1.57-3.29 3.65-4.29 6.01 1.73 4.39 6 7.43 11 7.43 2.11 0 4.09-.55 5.82-1.51l2.91 2.91 1.41-1.41L3.41 1.86zM12 18c-3.31 0-6.28-1.92-7.6-5 .86-2 2.37-3.56 4.25-4.38l2.06 2.06c-.45.67-.71 1.47-.71 2.32 0 2.21 1.79 4 4 4 .85 0 1.65-.26 2.32-.71l1.63 1.63c-1.16.69-2.5 1.08-3.95 1.08zm4.46-4.95l-3.51-3.51c.32-.32.74-.54 1.05-.54 1.66 0 3 1.34 3 3 0 .31-.22.73-.54 1.05z" />
	</svg>
);

const TEXT_ALIGN_ITEMS = [
	{
		value: 'left',
		label: __( 'Align text left', 'screencraft' ),
		icon: (
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
				<path d="M4 19.8h8.9v-1.5H4v1.5zm8.9-15.6H4v1.5h8.9V4.2zm-8.9 7v1.5h16v-1.5H4z" />
			</svg>
		),
	},
	{
		value: 'center',
		label: __( 'Align text center', 'screencraft' ),
		icon: (
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
				<path d="M7.5 19.8h9v-1.5h-9v1.5zm0-15.6v1.5h9V4.2h-9zM4 11.2v1.5h16v-1.5H4z" />
			</svg>
		),
	},
	{
		value: 'right',
		label: __( 'Align text right', 'screencraft' ),
		icon: (
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
				<path d="M11.1 19.8H20v-1.5h-8.9v1.5zm0-15.6v1.5H20V4.2h-8.9zM4 11.2v1.5h16v-1.5H4z" />
			</svg>
		),
	},
	{
		value: 'justify',
		label: __( 'Align text justify', 'screencraft' ),
		icon: (
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
				<path d="M4 19.8h16v-1.5H4v1.5zM4 4.2v1.5h16V4.2H4zm0 7v1.5h16v-1.5H4z" />
			</svg>
		),
	},
];

/**
 * Inspector panel rendered ONLY for the selected block.
 *
 * Kept as a separate component so its hooks always run unconditionally
 * (Rules of Hooks) and its state (e.g. active device tab) is owned by a
 * stable component instead of an HOC that toggles hooks on selection.
 *
 * @param {Object} props Block edit props.
 * @return {JSX.Element} Inspector controls.
 */
function ResponsiveInspector( props ) {
	const { attributes, setAttributes } = props;
	const scResponsive = attributes.scResponsive || {};
	const hide = scResponsive.hide || {};
	const roleLock = Boolean( scResponsive.roleLock );

	const breakpoints = getBreakpoints();
	const [ currentDevice, setCurrentDevice ] = useState( () => {
		if ( window.screencraftActiveDevice ) {
			return window.screencraftActiveDevice;
		}
		const largestId = breakpoints[ 0 ]?.id || 'desktop';
		window.screencraftActiveDevice = largestId;
		return largestId;
	} );

	const showUpgradeBanner =
		window.screencraftData?.showUpgradeBanner !== undefined
			? Boolean( window.screencraftData.showUpgradeBanner )
			: true;
	const isAdmin = Boolean(
		window.screencraftData?.isAdmin ?? window.screencraftData?.currentUser?.canManage
	);
	const canEditResponsive =
		window.screencraftData?.canEditResponsive !== undefined
			? Boolean( window.screencraftData.canEditResponsive )
			: true;

	// Lock controls for non-admin users when globally restricted or per-block Role Lock is active.
	const isLocked = ! canEditResponsive || ( roleLock && ! isAdmin );

	const updateHide = ( device, value ) => {
		setAttributes( {
			scResponsive: {
				...scResponsive,
				hide: {
					...hide,
					[ device ]: value,
				},
			},
		} );
	};

	const updateResponsiveSection = ( sectionKey, sectionValue ) => {
		setAttributes( {
			scResponsive: {
				...scResponsive,
				[ sectionKey ]: sectionValue,
			},
		} );
	};

	// Spacing controls state per active device (Free Core).
	const spacing = scResponsive.spacing || {};
	const deviceSpacing = spacing[ currentDevice ] || {};
	const currentPadding = deviceSpacing.padding || {};
	const currentMargin = deviceSpacing.margin || {};
	const effectiveSidebarStyles = resolveEffectiveStyles( scResponsive, currentDevice, breakpoints );
	const stripRevertSides = ( obj, stripAuto = false ) => {
		const out = {};
		if ( obj && typeof obj === 'object' ) {
			Object.keys( obj ).forEach( ( k ) => {
				const v = obj[ k ];
				if ( v !== undefined && v !== null && v !== '' && v !== 'revert' && ( ! stripAuto || v !== 'auto' ) ) {
					out[ k ] = v;
				}
			} );
		}
		return out;
	};
	const effectivePadding = stripRevertSides( effectiveSidebarStyles.spacing?.padding );
	const effectiveMargin = stripRevertSides( effectiveSidebarStyles.spacing?.margin, true );

	const [ hoveredSpacingType, setHoveredSpacingType ] = useState( null );

	const activeDeviceLabel =
		breakpoints.find( ( bp ) => bp.id === currentDevice )?.label ||
		currentDevice.charAt( 0 ).toUpperCase() + currentDevice.slice( 1 );

	const hasAnyValue = ( obj ) => {
		if ( ! obj || typeof obj !== 'object' ) {
			return false;
		}
		return Object.values( obj ).some( ( v ) => {
			if ( v && typeof v === 'object' ) {
				return hasAnyValue( v );
			}
			return v !== undefined && v !== null && String( v ).trim() !== '';
		} );
	};

	const hasSpacingSettings = hasAnyValue( scResponsive.spacing?.[ currentDevice ] );
	const hasTextAlignSettings = Boolean( scResponsive.textAlign?.[ currentDevice ] );

	// Update live visualizer highlight on the block canvas.
	useEffect( () => {
		const activeSpacingValues =
			hoveredSpacingType === 'margin'
				? effectiveMargin
				: hoveredSpacingType === 'padding'
					? effectivePadding
					: null;

		setSpacingVisualizer(
			props.clientId,
			hoveredSpacingType,
			activeSpacingValues,
			props.name
		);
		return () => {
			setSpacingVisualizer( null, null );
		};
	}, [
		props.clientId,
		hoveredSpacingType,
		effectiveMargin,
		effectivePadding,
		props.name,
	] );

	// Helper to normalize Core spacing value (string, axial, or 4-side object).
	const normalizeCoreSpacingValue = ( raw ) => {
		if ( ! raw ) {
			return null;
		}
		// Case 1: Simple string (e.g. "30px" or "var:preset|spacing|50") applies to all 4 sides.
		if ( typeof raw === 'string' ) {
			const str = raw.trim();
			if ( ! str ) {
				return null;
			}
			return {
				top: str,
				right: str,
				bottom: str,
				left: str,
			};
		}
		if ( typeof raw === 'object' ) {
			const result = {};
			// Check axial keys
			if (
				raw.vertical !== undefined &&
				raw.vertical !== '' &&
				raw.vertical !== null
			) {
				result.top = raw.vertical;
				result.bottom = raw.vertical;
			}
			if (
				raw.horizontal !== undefined &&
				raw.horizontal !== '' &&
				raw.horizontal !== null
			) {
				result.left = raw.horizontal;
				result.right = raw.horizontal;
			}
			// Explicit side keys take precedence if defined
			[ 'top', 'right', 'bottom', 'left' ].forEach( ( side ) => {
				const val = raw[ side ];
				if ( val !== undefined && val !== '' && val !== null ) {
					result[ side ] = val;
				}
			} );
			return Object.keys( result ).length > 0 ? result : null;
		}
		return null;
	};

	// Detect native WordPress Core spacing on the block.
	const coreSpacing = attributes?.style?.spacing || {};
	const hasCorePadding = Boolean(
		normalizeCoreSpacingValue( coreSpacing.padding )
	);
	const hasCoreMargin = Boolean(
		normalizeCoreSpacingValue( coreSpacing.margin )
	);
	const hasCoreSpacing = Boolean( hasCorePadding || hasCoreMargin );

	// Detect WordPress 7.0+ native blockVisibility hidden states in attributes.metadata.blockVisibility.
	const hasHiddenCoreVisibility = ( val ) => {
		if ( val === false ) {
			return true;
		}
		if ( val && typeof val === 'object' ) {
			return Object.values( val ).some( hasHiddenCoreVisibility );
		}
		return false;
	};
	const hasCoreVisibility = hasHiddenCoreVisibility( attributes?.metadata?.blockVisibility );

	const resetCoreVisibility = () => {
		const currentMetadata = attributes?.metadata && typeof attributes.metadata === 'object'
			? { ...attributes.metadata }
			: {};
		delete currentMetadata.blockVisibility;
		setAttributes( {
			metadata: Object.keys( currentMetadata ).length > 0 ? currentMetadata : undefined,
		} );
	};

	// Migrate native Core spacing into ScreenCraft Desktop spacing and reset Core.
	const migrateCoreSpacing = () => {
		const migratedPadding =
			normalizeCoreSpacingValue( coreSpacing.padding ) || {};
		const migratedMargin =
			normalizeCoreSpacingValue( coreSpacing.margin ) || {};

		const currentSpacing = scResponsive.spacing || {};
		const desktopSpacing = currentSpacing.desktop || {};

		const updatedDesktop = {
			...desktopSpacing,
		};
		if ( Object.keys( migratedPadding ).length > 0 ) {
			updatedDesktop.padding = {
				...( desktopSpacing.padding || {} ),
				...migratedPadding,
			};
		}
		if ( Object.keys( migratedMargin ).length > 0 ) {
			updatedDesktop.margin = {
				...( desktopSpacing.margin || {} ),
				...migratedMargin,
			};
		}

		const updatedSpacing = {
			...currentSpacing,
			desktop: updatedDesktop,
		};

		// Clean up style.spacing while preserving style.color, style.typography, etc.
		const currentStyle = attributes.style || {};
		const {
			padding: _p,
			margin: _m,
			...remainingSpacing
		} = currentStyle.spacing || {};

		const updatedStyle = { ...currentStyle };
		if ( Object.keys( remainingSpacing ).length > 0 ) {
			updatedStyle.spacing = remainingSpacing;
		} else {
			delete updatedStyle.spacing;
		}

		setAttributes( {
			scResponsive: {
				...scResponsive,
				spacing: updatedSpacing,
			},
			style:
				Object.keys( updatedStyle ).length > 0
					? updatedStyle
					: undefined,
		} );
	};

	// Check block alignment.
	const align = attributes.align;
	const isFullOrWide = align === 'full' || align === 'wide';

	const isConstrainedChild = () => {
		const docs = [ document ];
		const iframe = document.querySelector( 'iframe[name="editor-canvas"]' );
		if ( iframe && iframe.contentDocument ) {
			docs.push( iframe.contentDocument );
		}
		for ( const doc of docs ) {
			const el = doc.querySelector( `[data-block="${ props.clientId }"], #block-${ props.clientId }` );
			if ( el && el.parentElement ) {
				return el.parentElement.matches( '.is-layout-constrained, .is-root-container' );
			}
		}
		return false;
	};

	const updateDeviceSpacing = ( type, newValues ) => {
		const cleanValues = {};
		const inheritedSides = resolveEffectiveStyles(
			{ spacing: { ...spacing, [ currentDevice ]: undefined } },
			currentDevice,
			breakpoints
		).spacing?.[ type ] || {};
		const allowedSides = [ 'top', 'right', 'bottom', 'left' ];
		const useAutoReset = type === 'margin' && isConstrainedChild();

		allowedSides.forEach( ( side ) => {
			if ( isFullOrWide && type === 'margin' && ( side === 'left' || side === 'right' ) ) {
				return;
			}
			const val = newValues && typeof newValues === 'object' ? newValues[ side ] : undefined;
			if ( val !== undefined && val !== null && val !== '' ) {
				cleanValues[ side ] = val;
			} else if (
				inheritedSides[ side ] !== undefined &&
				inheritedSides[ side ] !== null &&
				inheritedSides[ side ] !== '' &&
				inheritedSides[ side ] !== 'revert'
			) {
				cleanValues[ side ] = useAutoReset && ( side === 'left' || side === 'right' ) ? 'auto' : 'revert';
			}
		} );

		const currentDeviceSpacing = { ...( spacing[ currentDevice ] || {} ) };
		if ( Object.keys( cleanValues ).length > 0 ) {
			currentDeviceSpacing[ type ] = cleanValues;
		} else {
			delete currentDeviceSpacing[ type ];
		}

		const updatedSpacing = { ...spacing };
		if ( Object.keys( currentDeviceSpacing ).length > 0 ) {
			updatedSpacing[ currentDevice ] = currentDeviceSpacing;
		} else {
			delete updatedSpacing[ currentDevice ];
		}

		setAttributes( {
			scResponsive: {
				...scResponsive,
				spacing:
					Object.keys( updatedSpacing ).length > 0
						? updatedSpacing
						: undefined,
			},
		} );
	};

	const handleResetDevice = ( deviceKey ) => {
		const updatedSc = { ...scResponsive };

		// 1. Clear hide / visibility for deviceKey
		if ( updatedSc.hide && typeof updatedSc.hide === 'object' ) {
			const newHide = { ...updatedSc.hide };
			delete newHide[ deviceKey ];
			if ( Object.keys( newHide ).length > 0 ) {
				updatedSc.hide = newHide;
			} else {
				delete updatedSc.hide;
			}
		}
		if ( updatedSc.visibility && typeof updatedSc.visibility === 'object' ) {
			const newVis = { ...updatedSc.visibility };
			delete newVis[ deviceKey ];
			if ( Object.keys( newVis ).length > 0 ) {
				updatedSc.visibility = newVis;
			} else {
				delete updatedSc.visibility;
			}
		}

		// 2. Clear spacing for deviceKey
		if ( updatedSc.spacing && typeof updatedSc.spacing === 'object' ) {
			const newSpacing = { ...updatedSc.spacing };
			delete newSpacing[ deviceKey ];
			if ( newSpacing.padding && typeof newSpacing.padding === 'object' ) {
				const newPad = { ...newSpacing.padding };
				delete newPad[ deviceKey ];
				newSpacing.padding = Object.keys( newPad ).length > 0 ? newPad : undefined;
			}
			if ( newSpacing.margin && typeof newSpacing.margin === 'object' ) {
				const newMar = { ...newSpacing.margin };
				delete newMar[ deviceKey ];
				newSpacing.margin = Object.keys( newMar ).length > 0 ? newMar : undefined;
			}
			const cleanSpacing = {};
			Object.keys( newSpacing ).forEach( ( k ) => {
				if ( newSpacing[ k ] !== undefined ) {
					cleanSpacing[ k ] = newSpacing[ k ];
				}
			} );
			if ( Object.keys( cleanSpacing ).length > 0 ) {
				updatedSc.spacing = cleanSpacing;
			} else {
				delete updatedSc.spacing;
			}
		}

		// 3. Clear textAlign for deviceKey
		if ( updatedSc.textAlign && typeof updatedSc.textAlign === 'object' ) {
			const newAlign = { ...updatedSc.textAlign };
			delete newAlign[ deviceKey ];
			if ( Object.keys( newAlign ).length > 0 ) {
				updatedSc.textAlign = newAlign;
			} else {
				delete updatedSc.textAlign;
			}
		}

		// 4. Clear layout (Pro Flex/Grid) for deviceKey
		if ( updatedSc.layout && typeof updatedSc.layout === 'object' ) {
			const newLayout = { ...updatedSc.layout };
			delete newLayout[ deviceKey ];
			if ( Object.keys( newLayout ).length > 0 ) {
				updatedSc.layout = newLayout;
			} else {
				delete updatedSc.layout;
			}
		}

		// 5. Clear background (Pro Background) for deviceKey
		if ( updatedSc.background && typeof updatedSc.background === 'object' ) {
			const newBg = { ...updatedSc.background };
			delete newBg[ deviceKey ];
			if ( Object.keys( newBg ).length > 0 ) {
				updatedSc.background = newBg;
			} else {
				delete updatedSc.background;
			}
		}

		// 6. Clear typography (Pro Typography) for deviceKey
		if ( updatedSc.typography && typeof updatedSc.typography === 'object' ) {
			const newTypo = { ...updatedSc.typography };
			delete newTypo[ deviceKey ];
			if ( Object.keys( newTypo ).length > 0 ) {
				updatedSc.typography = newTypo;
			} else {
				delete updatedSc.typography;
			}
		}

		setAttributes( {
			scResponsive: Object.keys( updatedSc ).length > 0 ? updatedSc : undefined,
		} );
	};

	const textAlign = scResponsive.textAlign || {};
	const currentTextAlign = textAlign[ currentDevice ] || '';
	const effectiveTextAlign =
		effectiveSidebarStyles.textAlign === 'revert' ? '' : ( effectiveSidebarStyles.textAlign || '' );
	const inheritedTextAlign = resolveEffectiveStyles(
		{ textAlign: { ...textAlign, [ currentDevice ]: undefined } },
		currentDevice,
		breakpoints
	).textAlign || '';

	const updateTextAlign = ( value ) => {
		const updatedTextAlign = { ...textAlign };
		if ( value ) {
			updatedTextAlign[ currentDevice ] = value;
		} else if ( inheritedTextAlign && inheritedTextAlign !== 'revert' ) {
			updatedTextAlign[ currentDevice ] = 'revert';
		} else {
			delete updatedTextAlign[ currentDevice ];
		}
		setAttributes( {
			scResponsive: {
				...scResponsive,
				textAlign:
					Object.keys( updatedTextAlign ).length > 0
						? updatedTextAlign
						: undefined,
			},
		} );
	};

	const hiddenBreakpointObjects = breakpoints.filter(
		( bp ) => Boolean( hide[ bp.id ] || scResponsive.visibility?.[ bp.id ] )
	);
	const hiddenDevices = hiddenBreakpointObjects.map( ( bp ) => bp.id );
	const hiddenDeviceNames = hiddenBreakpointObjects
		.map( ( bp ) => bp.label || ( bp.id.charAt( 0 ).toUpperCase() + bp.id.slice( 1 ) ) )
		.join( ', ' );

	const { openGeneralSidebar } = useDispatch( 'core/edit-post' ) || {};
	const handleToolbarClick = () => {
		if ( typeof openGeneralSidebar === 'function' ) {
			openGeneralSidebar( 'edit-post/block' );
		}
	};

	return (
		<>
			{ hiddenDevices.length > 0 && (
				<BlockControls group="other">
					<ToolbarGroup>
						<ToolbarButton
							icon={ hiddenIcon }
							label={ `Hidden on: ${ hiddenDeviceNames }` }
							onClick={ handleToolbarClick }
							className="sc-toolbar-visibility-indicator"
						/>
					</ToolbarGroup>
				</BlockControls>
			) }
			<InspectorControls>
				<PanelBody
					title={ __(
						'ScreenCraft Responsive Controls',
						'screencraft'
					) }
					initialOpen={ true }
					className="sc-inspector-panel"
				>
					{ isLocked && (
						<div className="sc-role-lock-banner" role="status">
							{ __(
								'🔒 Locked by Administrator — Responsive settings are read-only for your user role.',
								'screencraft'
							) }
						</div>
					) }

					<div className="sc-device-switcher-section">
						<span className="sc-section-label">
							{ __( 'Device View & Preview', 'screencraft' ) }
						</span>
						<DeviceSelector
							currentDevice={ currentDevice }
							onSelectDevice={ setCurrentDevice }
							scResponsive={ scResponsive }
							onResetDevice={ isLocked ? undefined : handleResetDevice }
						/>
					</div>

					<div className={ isLocked ? 'sc-panel-locked-controls' : undefined }>

					<div className="sc-visibility-controls">
						{ hasCoreVisibility && (
							<Notice
								status="warning"
								isDismissible={ false }
								className="sc-conflict-notice sc-visibility-conflict-notice"
							>
								<p>
									{ __(
										'WordPress Core native Block Visibility is active on this block and may conflict with ScreenCraft breakpoints.',
										'screencraft'
									) }
								</p>
								<Button
									variant="secondary"
									isSmall
									className="sc-migrate-btn sc-reset-core-visibility-btn"
									onClick={ resetCoreVisibility }
								>
									{ __( 'Reset Core Visibility', 'screencraft' ) }
								</Button>
							</Notice>
						) }

						<p className="sc-control-help">
							{ __(
								'Hide this block on specific devices:',
								'screencraft'
							) }
						</p>

						<div className="sc-visibility-toggles-list">
							{ breakpoints.map( ( bp ) => {
								const range = getBreakpointRangeLabel( bp );
								const subtext = range ? `(${ range })` : '';
								return (
									<ToggleControl
										key={ bp.id }
										label={
											subtext
												? `${ sprintf(
														/* translators: %s: device/breakpoint label. */
														__( 'Hide on %s', 'screencraft' ),
														bp.label
												  ) } ${ subtext }`
												: sprintf(
														/* translators: %s: device/breakpoint label. */
														__( 'Hide on %s', 'screencraft' ),
														bp.label
												  )
										}
										checked={ Boolean( hide[ bp.id ] || scResponsive.visibility?.[ bp.id ] ) }
										disabled={ isLocked }
										onChange={ ( val ) => updateHide( bp.id, val ) }
									/>
								);
							} ) }
						</div>
					</div>

					{ /* Responsive Spacing Section (Free Core) */ }
					<CollapsibleSection
						title={ __( 'Responsive Spacing', 'screencraft' ) }
						deviceLabel={ activeDeviceLabel }
						hasSettings={ hasSpacingSettings }
						defaultOpen={ true }
						blockId={ props.clientId }
						className="sc-spacing-controls-section"
					>
						{ /* Core spacing conflict warning & migration */ }
						{ hasCoreSpacing && (
							<Notice
								status="warning"
								isDismissible={ false }
								className="sc-conflict-notice"
							>
								<p>
									{ __(
										'WordPress Core spacing is active on this block, which may override ScreenCraft styles.',
										'screencraft'
									) }
								</p>
								<Button
									variant="secondary"
									isSmall
									className="sc-migrate-btn"
									onClick={ migrateCoreSpacing }
								>
									{ __(
										'Migrate to Desktop & Reset Core',
										'screencraft'
									) }
								</Button>
							</Notice>
						) }

						<SpacingControl
							label={ __( 'Padding', 'screencraft' ) }
							values={ effectivePadding }
							disabled={ isLocked }
							allowNegative={ false }
							onChange={ ( val ) =>
								updateDeviceSpacing( 'padding', val )
							}
							onMouseEnter={ () =>
								setHoveredSpacingType( 'padding' )
							}
							onMouseLeave={ () => setHoveredSpacingType( null ) }
						/>

						<SpacingControl
							label={ __( 'Margin', 'screencraft' ) }
							values={ effectiveMargin }
							disabled={ isLocked }
							allowNegative={ true }
							sides={
								isFullOrWide ? [ 'top', 'bottom' ] : undefined
							}
							splitOnAxis={ true }
							onChange={ ( val ) =>
								updateDeviceSpacing( 'margin', val )
							}
							onMouseEnter={ () =>
								setHoveredSpacingType( 'margin' )
							}
							onMouseLeave={ () => setHoveredSpacingType( null ) }
						/>
					</CollapsibleSection>

					{ /* Responsive Text Align Section (Free Core) */ }
					<CollapsibleSection
						title={ __( 'Text Align', 'screencraft' ) }
						deviceLabel={ activeDeviceLabel }
						hasSettings={ hasTextAlignSettings }
						defaultOpen={ false }
						blockId={ props.clientId }
						className="sc-text-align-section"
					>
						<ButtonGroup
							className="sc-text-align-group"
							aria-label={ __( 'Text Align', 'screencraft' ) }
						>
							{ TEXT_ALIGN_ITEMS.map( ( option ) => {
								const isActive = effectiveTextAlign === option.value;
								return (
									<Button
										key={ option.value }
										icon={ option.icon }
										label={ option.label }
										isPressed={ isActive }
										variant={ isActive ? 'primary' : 'secondary' }
										className={ `sc-text-align-btn ${ isActive ? 'is-active' : '' }` }
										disabled={ isLocked }
										onClick={ () =>
											updateTextAlign( isActive ? undefined : option.value )
										}
									/>
								);
							} ) }
						</ButtonGroup>
					</CollapsibleSection>

					{ /* Pro Features Section (loaded exclusively from /pro/ when installed) */ }
					{ ( () => {
						const proInspector = applyFilters( 'screencraft.proInspectorSection', null, {
							isAdmin,
							scResponsive,
							updateResponsiveSection,
							currentDevice,
							deviceLabel: activeDeviceLabel,
							blockId: props.clientId,
							isLocked,
						} );
						if ( proInspector ) {
							return proInspector;
						}
						if ( ! showUpgradeBanner ) {
							return null;
						}
						return (
							<div className="sc-pro-banner">
								<h4>{ __( 'Upgrade to ScreenCraft Pro', 'screencraft' ) }</h4>
								<ul className="sc-pro-checklist">
									<li>
										<span className="sc-pro-check" aria-hidden="true">&#10003;</span>
										<strong>{ __( 'Unlimited Custom Breakpoints', 'screencraft' ) }</strong>
									</li>
									<li>
										<span className="sc-pro-check" aria-hidden="true">&#10003;</span>
										<strong>{ __( 'Flex & Grid Direction & Order', 'screencraft' ) }</strong>
									</li>
									<li>
										<span className="sc-pro-check" aria-hidden="true">&#10003;</span>
										<strong>{ __( 'Responsive Typography (Size, Weight, Color & more)', 'screencraft' ) }</strong>
									</li>
									<li>
										<span className="sc-pro-check" aria-hidden="true">&#10003;</span>
										<strong>{ __( 'Per-Device Backgrounds & Colors', 'screencraft' ) }</strong>
									</li>
									<li>
										<span className="sc-pro-check" aria-hidden="true">&#10003;</span>
										<strong>{ __( 'Client Role Lock', 'screencraft' ) }</strong>
									</li>
								</ul>
								<Button
									variant="primary"
									className="sc-pro-cta-btn"
									href={ ( window.screencraftData && window.screencraftData.upgradeUrl ) || 'admin.php?page=screencraft-pricing' }
								>
									{ __( 'Upgrade to Pro →', 'screencraft' ) }
								</Button>
							</div>
						);
					} )() }
					</div>
				</PanelBody>
			</InspectorControls>
		</>
	);
}

export const withResponsiveControls = createHigherOrderComponent(
	( BlockEdit ) => {
		return ( props ) => {
			// Controls are shown ONLY for the selected block and never for isolated child blocks.
			const showInspector =
				props.isSelected && ! EXCLUDED_BLOCKS.includes( props.name );

			return (
				<>
					<BlockEdit { ...props } />
					{ showInspector && <ResponsiveInspector { ...props } /> }
				</>
			);
		};
	},
	'withResponsiveControls'
);

export function registerBlockEditHook() {
	addFilter(
		'editor.BlockEdit',
		'screencraft/with-responsive-controls',
		withResponsiveControls
	);

	// Add live responsive styles and visual indicator classes to the block in editor canvas.
	const withResponsiveEditorClasses = createHigherOrderComponent(
		( BlockListBlock ) => {
			return ( props ) => {
				if ( EXCLUDED_BLOCKS.includes( props.name ) ) {
					return <BlockListBlock { ...props } />;
				}

				// Query active preview device from Gutenberg editor store + ScreenCraft custom breakpoint events.
				const gutenbergDevice = useSelect( ( select ) => {
					const editor = select( 'core/editor' );
					const editPost = select( 'core/edit-post' );

					if (
						editor &&
						typeof editor.getDeviceType === 'function'
					) {
						return editor.getDeviceType().toLowerCase();
					}
					if (
						editPost &&
						typeof editPost.__experimentalGetPreviewDeviceType ===
							'function'
					) {
						return editPost
							.__experimentalGetPreviewDeviceType()
							.toLowerCase();
					}
					return 'desktop';
				}, [] );

				const breakpoints = getBreakpoints();
				const [ customDevice, setCustomDevice ] = useState(
					() => window.screencraftActiveDevice || breakpoints[ 0 ]?.id || null
				);

				useEffect( () => {
					const onDeviceChange = ( e ) => {
						setCustomDevice( e.detail || null );
					};
					window.addEventListener( 'screencraft:active-device-change', onDeviceChange );
					return () => {
						window.removeEventListener( 'screencraft:active-device-change', onDeviceChange );
					};
				}, [] );

				const activeDevice = customDevice || gutenbergDevice;

				const scResponsive = props.attributes?.scResponsive || {};
				const hide = scResponsive.hide || {};
				const isFullOrWide =
					props.attributes?.align === 'full' ||
					props.attributes?.align === 'wide';
				const isHiddenOnActive = Boolean(
					hide[ activeDevice ] ||
					scResponsive.visibility?.[ activeDevice ]
				);
				const allHiddenDevices = breakpoints
					.map( ( bp ) => bp.id )
					.filter( ( d ) => Boolean( hide[ d ] || scResponsive.visibility?.[ d ] ) );
				const hiddenDevicesKey = allHiddenDevices.join( ',' );
				const effectiveStyles = resolveEffectiveStyles( scResponsive, activeDevice, breakpoints );
				const effectiveSpacing = effectiveStyles.spacing;
				const effectiveSpacingKey = JSON.stringify( effectiveSpacing );
				const effectiveTextAlign = effectiveStyles.textAlign;
				const effectiveLayout = effectiveStyles.layout;
				const effectiveLayoutKey = JSON.stringify( effectiveLayout );
				const effectiveBackground = effectiveStyles.background;
				const effectiveBackgroundKey = JSON.stringify( effectiveBackground );
				const effectiveTypography = effectiveStyles.typography;
				const effectiveTypographyKey = JSON.stringify( effectiveTypography );

				// Live preview style injector for active device (inherits Desktop base styles).
				useEffect( () => {
					updateBlockLiveSpacing(
						props.clientId,
						effectiveSpacing,
						isFullOrWide,
						props.name,
						isHiddenOnActive,
						activeDevice,
						allHiddenDevices,
						effectiveTextAlign,
						effectiveLayout,
						effectiveBackground,
						effectiveTypography
					);
					return () => {
						removeBlockLiveSpacing( props.clientId );
					};
				}, [
					props.clientId,
					effectiveSpacingKey,
					activeDevice,
					isFullOrWide,
					props.name,
					isHiddenOnActive,
					hiddenDevicesKey,
					effectiveTextAlign,
					effectiveLayoutKey,
					effectiveBackgroundKey,
					effectiveTypographyKey,
				] );

				const classes = [];
				if ( hide.desktop ) classes.push( 'sc-editor-hidden-desktop' );
				if ( hide.tablet ) classes.push( 'sc-editor-hidden-tablet' );
				if ( hide.mobile ) classes.push( 'sc-editor-hidden-mobile' );
				if ( isHiddenOnActive ) classes.push( 'sc-editor-hidden-active' );

				const existingClassName = props.className || '';
				const combinedClassName = classes.length
					? existingClassName
						? `${ existingClassName } ${ classes.join( ' ' ) }`
						: classes.join( ' ' )
					: existingClassName;

				return (
					<BlockListBlock
						{ ...props }
						className={ combinedClassName || undefined }
					/>
				);
			};
		},
		'withResponsiveEditorClasses'
	);

	addFilter(
		'editor.BlockListBlock',
		'screencraft/with-editor-classes',
		withResponsiveEditorClasses
	);
}
