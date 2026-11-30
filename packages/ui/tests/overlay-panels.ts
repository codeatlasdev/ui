import { expect } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import AlertDialogHarness from "../src/lib/components/AlertDialog/AlertDialog.test.svelte";
import ComboboxHarness from "../src/lib/components/Combobox/ComboboxHarness.test.svelte";
import CommandPaletteHarness from "../src/lib/components/CommandPalette/CommandPalette.test.svelte";
import DialogHarness from "../src/lib/components/Dialog/Dialog.test.svelte";
import DocsSearchHarness from "../src/lib/components/Docs/DocsSearchHarness.test.svelte";
import DrawerHarness from "../src/lib/components/Drawer/Drawer.test.svelte";
import DropdownHarness from "../src/lib/components/DropdownMenu/DropdownMenu.test.svelte";
import NavigationMenuHarness from "../src/lib/components/NavigationMenu/NavigationMenu.test.svelte";
import NotificationBellHarness from "../src/lib/components/NotificationBell/NotificationBell.test.svelte";
import PopoverHarness from "../src/lib/components/Popover/Popover.test.svelte";
import SelectHarness from "../src/lib/components/Select/SelectHarness.test.svelte";
import SheetHarness from "../src/lib/components/Sheet/Sheet.test.svelte";
import TourHarness from "../src/lib/components/Tour/TourHarness.test.svelte";

/** One overlay panel the opaque-overlay contract measures (#1158, #1299). */
export interface OverlayPanel {
	/** The component file, as keyed in `OVERLAY_CENSUS`. */
	file: string;
	/** Mounts the harness and opens the panel. */
	open: () => Promise<unknown>;
	/** The element that paints the panel's fill. */
	panel: string;
}

const click = (name: string | RegExp) => async () => {
	await page.getByRole("button", { name }).first().click();
};
const mount =
	(harness: Parameters<typeof render>[0], then: () => Promise<unknown>, props = {}) =>
	async () => {
		await render(harness, props);
		await then();
	};
const none = async () => {};

export const OVERLAY_PANELS: OverlayPanel[] = [
	{
		file: "Dialog/Dialog.svelte",
		open: mount(DialogHarness, click("Open")),
		panel: "dialog.ca-dialog",
	},
	{
		file: "AlertDialog/AlertDialog.svelte",
		open: mount(AlertDialogHarness, click("Delete item")),
		panel: "dialog.ca-alert-dialog",
	},
	{
		file: "Drawer/Drawer.svelte",
		open: mount(DrawerHarness, click("Open filters")),
		panel: "dialog.ca-drawer",
	},
	{
		file: "Sheet/Sheet.svelte",
		open: mount(SheetHarness, click("Open sheet")),
		panel: "dialog.ca-sheet",
	},
	{
		file: "Popover/Popover.svelte",
		open: mount(PopoverHarness, click("Details")),
		panel: ".ca-popover-content",
	},
	{
		file: "DropdownMenu/DropdownMenu.svelte",
		open: mount(DropdownHarness, click("Actions")),
		panel: ".ca-dropdown-content",
	},
	{
		file: "Select/Select.svelte",
		open: mount(SelectHarness, click("Letter"), { label: "Letter", placeholder: "Choose" }),
		panel: ".ca-sel__content",
	},
	{
		file: "Combobox/Combobox.svelte",
		open: mount(ComboboxHarness, click("State"), { label: "State", placeholder: "Choose" }),
		panel: ".ca-combobox__content",
	},
	{
		file: "CommandPalette/CommandPalette.svelte",
		open: mount(CommandPaletteHarness, click("Open palette")),
		panel: "dialog.ca-cmd-dialog",
	},
	{
		file: "NotificationBell/NotificationBell.svelte",
		open: mount(NotificationBellHarness, click(/notifications$/i)),
		panel: ".ca-notif-panel",
	},
	{
		file: "NavigationMenu/NavigationMenuItem.svelte",
		open: mount(NavigationMenuHarness, click("Products")),
		panel: ".ca-navmenu-panel",
	},
	{ file: "Tour/Tour.svelte", open: mount(TourHarness, none), panel: ".ca-tour" },
	{
		file: "Docs/DocsSearch.svelte",
		open: mount(DocsSearchHarness, none, { index: [], open: true }),
		panel: "dialog.ca-docs-search",
	},
];

/** Opens `p` and returns its panel once it is in the page, entrance animations finished. */
export async function openPanel(p: OverlayPanel): Promise<HTMLElement> {
	await p.open();
	await expect.poll(() => document.querySelector(p.panel)).toBeTruthy();
	const el = document.querySelector(p.panel) as HTMLElement;
	for (const a of el.getAnimations({ subtree: true })) a.finish();
	return el;
}

/** sRGB 0-255 and alpha 0-1. */
export type RGBA = [r: number, g: number, b: number, a: number];
let ctx: CanvasRenderingContext2D | null = null;
/** Any computed CSS color (oklab, color(srgb ...), color-mix results) as sRGB 0-255 plus alpha. */
export function rgba(color: string): RGBA {
	ctx ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	if (!ctx) throw new Error("no 2d canvas");
	ctx.clearRect(0, 0, 1, 1);
	ctx.fillStyle = "#000";
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
	return a === 0 ? [0, 0, 0, 0] : [(r * 255) / a, (g * 255) / a, (b * 255) / a, a / 255];
}
