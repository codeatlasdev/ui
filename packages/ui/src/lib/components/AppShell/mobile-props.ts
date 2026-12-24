import type { Component, Snippet } from "svelte";
import type { ShellCrashProps } from "./crash-types.js";
import type { PhoneNav } from "./phone-nav.js";
import type { ShellSlot } from "./shell-slot.js";
import type { NavMoreGroup, NavMoreSheetProps } from "./types.js";

/** `AppShellLayout`'s props for the phone layout: its breakpoint, header and bottom navigation. */
export interface ShellMobileProps extends ShellCrashProps {
	/**
	 * Width in px from which the rail and panel show; below it the mobile header and the bottom
	 * navigation take over. Unset, the switch is the static 900px media query, painted before any
	 * JS. Set, the shell follows a `matchMedia` at this width and marks its root
	 * `data-ca-shell="mobile|desktop"` (a media query cannot read a prop); a server-rendered page
	 * shows the 900px layout until it hydrates.
	 */
	mobileBreakpoint?: number;
	/**
	 * Renders the header (brand, page title, `mobileHeaderActions`) in the mobile layout. `false` renders
	 * none and sets `--ca-shell-inset-top: 0`: for a design that puts the page title inside the
	 * page itself. Without a header the brand and `mobileHeaderActions` are not shown on mobile,
	 * so keep an account entry point elsewhere (`bottomNavOverflow`).
	 * A snippet replaces the header with your own: pass the opt-in `RouteHeader` for a Back button, the
	 * route's title and its "+" from a `defineRoutes` registry (opt-in, so none of it weighs on the shell).
	 */
	mobileHeader?: boolean | Snippet<[{ pushed: boolean }]>;
	/**
	 * Most tabs on the mobile bottom navigation. With more modules the first `bottomNavPrimary - 1`
	 * stay and the last tab is "More", a dialog with the rest. Default 5.
	 */
	bottomNavPrimary?: number;
	/**
	 * Ids of the modules that are tabs on the mobile bottom navigation, in bar order. Every other
	 * module goes to "More" (the tab shows only when something is left there). Replaces
	 * `bottomNavPrimary`; an unknown id is skipped.
	 */
	bottomNavTabs?: string[];
	/**
	 * The phone's tabs and "More" from the same `modules`, in place of `bottomNavTabs` and `bottomNavGroups`:
	 * `phone={phoneTabs({ tabs: ['/', 'sales'] })}` with `moreSheet={NavMoreSheet}`.
	 */
	phone?: PhoneNav;
	/** The mark of the current tab of the bottom navigation: `BottomNav`'s `indicator`. @default 'line' */
	bottomNavIndicator?: "line" | "pill";
	/**
	 * Link rows for the "More" sheet, in place of the grid of the modules that did not fit: a map of
	 * the app with a title per group, internal routes (`aria-current` on the current one, `onNavigate`
	 * on a click, the sheet closes) and external links. Needs `moreSheet={NavMoreSheet}`.
	 */
	bottomNavGroups?: NavMoreGroup[];
	/**
	 * Replaces the built-in "More" dialog with another component: pass the exported `NavMoreSheet`
	 * for a full `Sheet` (swipe to dismiss, exit animation). Opt-in because `Sheet` adds about 10 kB
	 * gzip to the shell; the built-in dialog is a plain native `<dialog>` and costs about 1 kB.
	 */
	moreSheet?: Component<NavMoreSheetProps>;
	/** Extra content in the "More" dialog under the modules (search, account, sign out). */
	bottomNavOverflow?: Snippet;
	/**
	 * Compact controls rendered at the trailing edge of the single mobile header
	 * (session/workspace switcher, account menu…). In the mobile layout the desktop `header`
	 * snippet is hidden, so put anything that must stay reachable here.
	 */
	mobileHeaderActions?: Snippet;
	/**
	 * Replaces the plain page-title text in the mobile header, e.g. a tappable session
	 * title that opens a Sheet. It fills the space between the brand and `mobileHeaderActions`.
	 */
	mobileTitle?: Snippet;
	/**
	 * The current context of the app (the workspace, the tenant an admin acts as): the exported `ShellContext`.
	 * It sits at the top of the panel or the sidebar (only its mark in a collapsed one) and, on phones, at the end
	 * of the mobile header as a compact control: the page stays the header's title. For the rail put it in
	 * `railTop`; it shows its mark only. `ShellContext`'s `elevated` draws the administrative band while elevated.
	 */
	context?: Snippet<[ShellSlot]>;
	/**
	 * A notice above every page (a lost connection, an unlinked account, a plan limit): rendered at
	 * the top of the content region in the page column, so it starts on the same edge as a default
	 * `PageShell` title and body, and scrolls with the page (#1337).
	 */
	banner?: Snippet;
	/**
	 * `id` given to the content region, the target of the skip link. By default the region is the
	 * page's `<main id tabindex="-1">` landmark. Pass `null` when your own
	 * `<main id="main" tabindex="-1">` is the target: the region then renders as a plain `div`
	 * so the page never gets two landmarks.
	 */
	mainId?: string | null;
	/**
	 * Render the "Skip to content" link. Turn it off when the shell is embedded in a page
	 * that already has one (a framed demo, a preview), so the page does not get two.
	 */
	skipLink?: boolean;
	/**
	 * First-run mode: no rail, panel, headers or bottom navigation; the page fills the viewport, so
	 * a Continue or Skip button is never under a bar. The first run belongs to the shell, not to a
	 * tab. The page snippet stays mounted, so flipping this to `false` when the flow ends reveals
	 * the navigation over a page that has been loading all along. Decide it with one rule (nothing
	 * paired yet), derived from state, not written from the page.
	 */
	fullscreen?: boolean;
	/**
	 * Below the breakpoint, show the bottom bar (default). `false` for a pushed screen (a record, a thread, an
	 * editor): the bar and the space it reserved go in the same render, so a detail never shows under the tabs,
	 * and the mobile header (`RouteHeader` with `onBack`) leads back. Decide it from the route, not from data:
	 * `bottomNav={!routes.showsBack(pathname)}`. Desktop is unchanged.
	 */
	bottomNav?: boolean;
}
