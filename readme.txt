=== ScreenCraft – Universal Responsive Blocks ===
Contributors: igi66, freemius
Tags: gutenberg, responsive, breakpoints, block editor, visibility
Requires at least: 6.5
Tested up to: 7.1
Stable tag: 1.0.0
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Add responsive padding, margin, visibility, text alignment, and custom breakpoints to any Gutenberg block with zero bloat.

== Description ==

**ScreenCraft** brings true per-device responsive controls directly into the native WordPress Gutenberg Block Editor — without heavy page builders, bloated CSS frameworks, or extra DOM wrappers.

Designed for speed, clean markup, and full compatibility with modern Block Themes and Classic Themes alike, ScreenCraft lets you fine-tune how any core or third-party block looks across Desktop, Tablet, and Mobile devices.

### Why ScreenCraft Is Lighter and Faster

* **Zero Bloat Architecture:** No external CSS frameworks, no heavy frontend JavaScript libraries, and zero assets loaded when blocks do not use ScreenCraft controls.
* **Clean HTML Without Extra `<div>` Wrappers:** Styles are attached directly to the block's existing root element via a lightweight class and scoped inline `<style>` rules.
* **Full `theme.json` CSS Variable Support:** Use your active theme's native spacing presets (`var(--wp--preset--spacing--*)`) alongside custom `px`, `rem`, `em`, `%`, `vw`, and `vh` units.
* **Server-Side Block Visibility (`render_block`):** Blocks hidden on a specific device can be cleanly handled with server-side rendering and responsive CSS rules, preventing layout shift and flash of unstyled content (FOUC).

### Free Features

* **Responsive Padding & Margin:** Set independent per-device top, right, bottom, and left spacing with linked/unlinked sides and full `theme.json` preset support.
* **Device Visibility Controls:** Hide or show any Gutenberg block on Desktop, Tablet, or Mobile with a single click.
* **Responsive Text Alignment:** Adjust text alignment (`left`, `center`, `right`, `justify`) per breakpoint.
* **Customizable Tablet & Mobile Breakpoints:** Define your exact Tablet and Mobile breakpoint widths in the **ScreenCraft** admin menu.
* **Core Conflict Resolution:** Built-in helpers to migrate or disable conflicting WordPress core spacing/visibility settings cleanly.

### ScreenCraft Pro Features

* **Unlimited Custom Breakpoints:** Add any number of `min-width` or `max-width` breakpoints beyond Desktop, Tablet, and Mobile.
* **Responsive Typography:** Control font size, line height, font weight, letter spacing, and text color per device.
* **Responsive Flex & Grid Layout:** Adjust direction (including `column-reverse` and `row-reverse`), justify content, align items, gap, wrap, and CSS `order` per breakpoint.
* **Per-Device Backgrounds:** Customize background colors and responsive background images for each viewport.
* **Client Role Lock:** Restrict which WordPress user roles can edit responsive block controls and lock individual blocks from client edits.

== Installation ==

1. Upload the `screencraft` folder to the `/wp-content/plugins/` directory, or install the plugin directly through the WordPress **Plugins → Add New** screen.
2. Activate the plugin through the **Plugins** menu in WordPress.
3. Open any post, page, or template in the Gutenberg Block Editor and select a block to see the **ScreenCraft** responsive panels in the right-hand inspector sidebar.
4. *(Optional)* Go to **ScreenCraft** in your WordPress admin menu to customize your Tablet and Mobile breakpoint widths.

== Frequently Asked Questions ==

= Does ScreenCraft work with any WordPress theme? =

Yes. ScreenCraft works with both modern Block Themes (`theme.json` / Full Site Editing) and Classic Themes. When your theme defines spacing presets in `theme.json`, ScreenCraft automatically surfaces them in the Padding and Margin controls.

= How does hiding blocks on Desktop, Tablet, or Mobile affect SEO and performance? =

ScreenCraft uses the `render_block` filter and minimal scoped CSS rules to handle device visibility without loading heavy frontend scripts or causing layout flicker. When a block is hidden on all breakpoints or on the active server-rendered context, unnecessary output is avoided cleanly.

= Does ScreenCraft add extra HTML wrapper elements around my blocks? =

No. Unlike many block-extension plugins, ScreenCraft never wraps your blocks in extra `<div>` containers. It adds a single lightweight class to the block's existing root element and outputs minimal, deduplicated inline CSS only for the rules you configure.

= Where can I change the default Tablet and Mobile breakpoint widths? =

Navigate to **ScreenCraft** in your WordPress Admin sidebar. From there you can set custom pixel thresholds for Tablet and Mobile breakpoints, or reset them to defaults at any time.

= Can I mix theme spacing presets and custom pixel/rem values? =

Yes. Each side of Padding and Margin supports both your theme's `theme.json` spacing presets and custom CSS units (`px`, `rem`, `em`, `%`, `vw`, `vh`), including explicit inheritance and per-breakpoint resets.

== Screenshots ==

1. Responsive Padding & Margin controls in the Gutenberg block inspector sidebar.
2. Per-device block visibility toggles (Hide on Desktop, Tablet, and Mobile).
3. Theme preset spacing selector integrated with `theme.json` variables.
4. ScreenCraft Breakpoints settings page in the WordPress admin dashboard.
5. ScreenCraft Pro controls (Responsive Typography, Flex & Grid Layout, Backgrounds, and Role Lock) in the block inspector.

== Changelog ==

= 1.0.0 =
* Initial release of ScreenCraft.
* Added Responsive Padding & Margin controls with `theme.json` preset support.
* Added Hide on Desktop, Tablet, and Mobile visibility toggles.
* Added Responsive Text Alignment per breakpoint.
* Added customizable Tablet and Mobile breakpoints in the admin settings page.
* Added conflict detection and migration tools for core Gutenberg spacing.

== Upgrade Notice ==

= 1.0.0 =
Initial public release of ScreenCraft – Universal Responsive Blocks.
