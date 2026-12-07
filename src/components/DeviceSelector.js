import {
	Button,
	ButtonGroup,
	SelectControl,
	Modal,
	__experimentalConfirmDialog as ExperimentalConfirmDialog,
	ConfirmDialog as StableConfirmDialog,
} from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { getBreakpoints, getBreakpointById, getBreakpointRangeLabel } from '../utils/breakpoints';
import { hasDeviceSettings } from '../utils/constants';
import { applyEditorCanvasWidth } from '../utils/preview-engine';

const ConfirmDialog = StableConfirmDialog || ExperimentalConfirmDialog;

export { hasDeviceSettings };

/**
 * Full-width DeviceSelector component with dynamic ranges, dot indicators, and per-device reset.
 *
 * @param {Object}   props                 Component props.
 * @param {string}   props.currentDevice   Selected device ID.
 * @param {Function} props.onSelectDevice  Callback when device changes.
 * @param {boolean}  props.syncCanvas      Whether to sync canvas preview.
 * @param {Object}   props.scResponsive    Block scResponsive attribute.
 * @param {Function} props.onResetDevice   Callback when resetting a specific device.
 * @return {JSX.Element}
 */
export const DeviceSelector = ( {
	currentDevice,
	onSelectDevice,
	syncCanvas = true,
	scResponsive = {},
	onResetDevice,
} ) => {
	const breakpoints = getBreakpoints();

	// Query Gutenberg's native device preview state.
	const gutenbergDeviceType = useSelect( ( select ) => {
		const editor = select( 'core/editor' );
		const editPost = select( 'core/edit-post' );

		if ( editor && typeof editor.getDeviceType === 'function' ) {
			return editor.getDeviceType();
		}
		if ( editPost && typeof editPost.__experimentalGetPreviewDeviceType === 'function' ) {
			return editPost.__experimentalGetPreviewDeviceType();
		}
		return 'Desktop';
	}, [] );

	const { setDeviceType } = useDispatch( 'core/editor' ) || {};
	const { __experimentalSetPreviewDeviceType } = useDispatch( 'core/edit-post' ) || {};

	const activeDeviceId = currentDevice || gutenbergDeviceType?.toLowerCase() || 'desktop';
	const activeBreakpoint = getBreakpointById( activeDeviceId );
	const activeRangeLabel = getBreakpointRangeLabel( activeBreakpoint );
	const activeDeviceLabel =
		activeBreakpoint?.label ||
		activeDeviceId.charAt( 0 ).toUpperCase() + activeDeviceId.slice( 1 );

	const [ isResetConfirmOpen, setIsResetConfirmOpen ] = useState( false );

	const handleConfirmReset = () => {
		setIsResetConfirmOpen( false );
		if ( typeof onResetDevice === 'function' ) {
			onResetDevice( activeDeviceId );
		}
	};

	// If the user clicks WP Core's native top-bar Preview button (Tablet/Mobile), map it to
	// ScreenCraft's breakpoint state and immediately reset Core's deviceType back to 'Desktop'
	// so Gutenberg never injects hardcoded 780px/360px inline widths or crops the iframe height.
	const prevGutenbergDeviceRef = useRef( gutenbergDeviceType );
	useEffect( () => {
		if ( gutenbergDeviceType && gutenbergDeviceType !== prevGutenbergDeviceRef.current ) {
			prevGutenbergDeviceRef.current = gutenbergDeviceType;
			const normalized = gutenbergDeviceType.toLowerCase();
			if ( normalized === 'tablet' || normalized === 'mobile' ) {
				window.screencraftActiveDevice = normalized;
				window.dispatchEvent( new CustomEvent( 'screencraft:active-device-change', { detail: normalized } ) );
				if ( typeof onSelectDevice === 'function' ) {
					onSelectDevice( normalized );
				}
				prevGutenbergDeviceRef.current = 'Desktop';
				if ( setDeviceType ) {
					setDeviceType( 'Desktop' );
				} else if ( __experimentalSetPreviewDeviceType ) {
					__experimentalSetPreviewDeviceType( 'Desktop' );
				}
			}
		}
	}, [ gutenbergDeviceType, onSelectDevice, setDeviceType, __experimentalSetPreviewDeviceType ] );

	// Apply custom pixel widths to editor canvas whenever active breakpoint changes.
	useEffect( () => {
		if ( syncCanvas && activeBreakpoint ) {
			applyEditorCanvasWidth( activeBreakpoint );
		}
	}, [ activeBreakpoint, syncCanvas ] );

	// Handle device change from buttons or dropdown.
	const changeDevice = ( deviceId ) => {
		window.screencraftActiveDevice = deviceId;
		window.dispatchEvent( new CustomEvent( 'screencraft:active-device-change', { detail: deviceId } ) );

		if ( typeof onSelectDevice === 'function' ) {
			onSelectDevice( deviceId );
		}

		const targetBp = getBreakpointById( deviceId );

		if ( syncCanvas ) {
			// Apply exact pixel width onto editor canvas.
			applyEditorCanvasWidth( targetBp );

			// Always keep Gutenberg's native deviceType on 'Desktop' so WP Core never injects
			// hardcoded 780px/360px inline widths or crops the iframe height.
			if ( gutenbergDeviceType && gutenbergDeviceType !== 'Desktop' ) {
				prevGutenbergDeviceRef.current = 'Desktop';
				if ( setDeviceType ) {
					setDeviceType( 'Desktop' );
				} else if ( __experimentalSetPreviewDeviceType ) {
					__experimentalSetPreviewDeviceType( 'Desktop' );
				}
			}
		}
	};

	const hasManyBreakpoints = breakpoints.length > 3;

	return (
		<div className="sc-device-selector-wrapper">
			{ hasManyBreakpoints ? (
				/* Render SelectControl dropdown when more than 3 breakpoints exist (Pro) */
				<div className="sc-device-dropdown-container">
					<SelectControl
						className="sc-device-select-control"
						label={ __( 'Select Device / Breakpoint', 'screencraft' ) }
						hideLabelFromVision={ true }
						value={ activeDeviceId }
						options={ breakpoints.map( ( bp ) => {
							const hasSettings = hasDeviceSettings( scResponsive, bp.id );
							return {
								value: bp.id,
								label: `${ bp.label } (${ getBreakpointRangeLabel( bp ) })${ hasSettings ? ' ●' : '' }`,
							};
						} ) }
						onChange={ changeDevice }
					/>
				</div>
			) : (
				/* Render clean segmented ButtonGroup for standard 3 breakpoints */
				<ButtonGroup className="sc-device-button-group" aria-label={ __( 'Device View & Preview', 'screencraft' ) }>
					{ breakpoints.map( ( dev ) => {
						const isActive = activeDeviceId === dev.id;
						const hasSettings = hasDeviceSettings( scResponsive, dev.id );
						return (
							<Button
								key={ dev.id }
								data-device={ dev.id }
								className={ `sc-device-btn ${ isActive ? 'is-active' : '' }` }
								variant={ isActive ? 'primary' : 'tertiary' }
								icon={ dev.icon || 'desktop' }
								onClick={ () => changeDevice( dev.id ) }
								aria-pressed={ isActive }
							>
								<span className="sc-device-btn-label">{ dev.label }</span>
								{ hasSettings && (
									<span
										className="sc-device-has-settings-dot"
										aria-hidden="true"
									/>
								) }
							</Button>
						);
					} ) }
				</ButtonGroup>
			) }

			{ /* Dynamic helper text right below the switcher showing active breakpoint range & reset link */ }
			{ activeRangeLabel && (
				<div className="sc-device-range-helper">
					<div className="sc-range-info">
						<span className="sc-range-prefix">{ __( 'Breakpoint', 'screencraft' ) }:</span>
						<span className="sc-range-tag">{ activeRangeLabel }</span>
					</div>
					{ hasDeviceSettings( scResponsive, activeDeviceId ) && typeof onResetDevice === 'function' && (
						<Button
							variant="link"
							isDestructive
							className="sc-device-reset-button"
							onClick={ () => setIsResetConfirmOpen( true ) }
						>
							{ __( 'Reset', 'screencraft' ) }
						</Button>
					) }
				</div>
			) }

			{ isResetConfirmOpen && ConfirmDialog ? (
				<ConfirmDialog
					isOpen={ isResetConfirmOpen }
					onConfirm={ handleConfirmReset }
					onCancel={ () => setIsResetConfirmOpen( false ) }
					confirmButtonText={ __( 'Reset', 'screencraft' ) }
					cancelButtonText={ __( 'Cancel', 'screencraft' ) }
				>
					{ sprintf(
						/* translators: %s: device name (Desktop, Tablet, or Mobile). */
						__( 'Reset all responsive settings for %s on this block?', 'screencraft' ),
						activeDeviceLabel
					) }
				</ConfirmDialog>
			) : isResetConfirmOpen && Modal ? (
				<Modal
					title={ __( 'Confirm Reset', 'screencraft' ) }
					onRequestClose={ () => setIsResetConfirmOpen( false ) }
				>
					<p>
						{ sprintf(
							/* translators: %s: device name (Desktop, Tablet, or Mobile). */
							__( 'Reset all responsive settings for %s on this block?', 'screencraft' ),
							activeDeviceLabel
						) }
					</p>
					<div style={ { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' } }>
						<Button variant="tertiary" onClick={ () => setIsResetConfirmOpen( false ) }>
							{ __( 'Cancel', 'screencraft' ) }
						</Button>
						<Button variant="primary" isDestructive onClick={ handleConfirmReset }>
							{ __( 'Reset', 'screencraft' ) }
						</Button>
					</div>
				</Modal>
			) : null }
		</div>
	);
};

export default DeviceSelector;
