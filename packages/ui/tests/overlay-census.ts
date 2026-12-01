/**
 * Every component that opens a `<dialog>` or a `FloatingLayer`, and how its panel answers to the
 * opaque-overlay contract (#1158, #1299). `"measured"`: `tests/overlay-panels.ts` mounts it and the
 * browser tests measure its fill (alpha, text contrast over a busy page, painted from the overlay
 * tokens). Otherwise the reason it is outside the contract. `overlay-census.test.ts` fails when a
 * component opens an overlay and is missing here, so a new overlay cannot skip the contract.
 */
export const OVERLAY_CENSUS: Record<string, string> = {
	"AlertDialog/AlertDialog.svelte": "measured",
	"Combobox/Combobox.svelte": "measured",
	"CommandPalette/CommandPalette.svelte": "measured",
	"Dialog/Dialog.svelte": "measured",
	"Docs/DocsSearch.svelte": "measured",
	"Drawer/Drawer.svelte": "measured",
	"DropdownMenu/DropdownMenu.svelte": "measured",
	"NavigationMenu/NavigationMenuItem.svelte": "measured",
	"NotificationBell/NotificationBell.svelte": "measured",
	"Popover/Popover.svelte": "measured",
	"Select/Select.svelte": "measured",
	"Sheet/Sheet.svelte": "measured",
	"Tour/Tour.svelte": "measured",
	"DropdownMenu/DropdownMenuSub.svelte":
		"the same `.ca-dropdown-content glass-overlay` panel as DropdownMenu",
	"HoverCard/HoverCard.svelte":
		"the same `.glass-overlay` fill as NavigationMenuItem; opens on hover only",
	"DataTable/DataTableColumnToggle.svelte":
		"paints `--ca-overlay-bg` like Popover; mounting it needs a TanStack table",
	"DataTable/DataTableFacetedFilter.svelte":
		"paints `--ca-overlay-bg` like Popover; mounting it needs a TanStack table",
	"Chat/MessageComposer.svelte":
		"the suggestion list is a `.ca-composer__list glass-overlay` panel like Popover; mounting it needs triggers and a typed word",
	"Tooltip/Tooltip.svelte":
		"an inverse label (`--ca-tooltip-bg` with its own text pair), not a panel",
	"AppShell/RailTooltip.svelte":
		"the Tooltip label (`--ca-tooltip-bg` with its own text pair) beside a rail icon, with a description and a keycap",
	"InfoTip/InfoTip.svelte":
		"the Tooltip label (`--ca-tooltip-bg` with its own text pair) opened by tap, hover or focus",
	"Lightbox/Lightbox.svelte":
		"a media viewer: light text on a near-black scrim, not a themed panel",
	"MobilePane/MobilePane.svelte":
		"a full-screen pane that replaces the page: it paints the page surface",
	"AppShell/BottomNav.svelte":
		"the built-in More dialog is a bare native dialog by design (about 1 kB): the UA Canvas/CanvasText pair; `moreSheet={NavMoreSheet}` is the themed one, a Sheet",
	"MasterDetail/MasterDetail.svelte":
		"the detail pane goes full screen on a phone: it paints the page surface",
};
