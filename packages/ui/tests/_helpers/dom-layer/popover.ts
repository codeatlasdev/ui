import { afterAll, beforeAll } from "bun:test";

const API = ["showPopover", "hidePopover"] as const;

/**
 * happy-dom has no Popover API. A test file that renders a floating layer (menu, popover, listbox, picker) calls this
 * at its top level: no-op `showPopover` / `hidePopover` for that file only, removed after it so no other file's
 * popovers start entering the layer stack. Placement and the top layer are browser facts, checked by hand.
 */
export function stubPopoverApi(): void {
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
	let added: string[] = [];
	beforeAll(() => {
		added = API.filter((name) => !(name in proto));
		for (const name of added) proto[name] = () => {};
	});
	afterAll(() => {
		for (const name of added) delete proto[name];
	});
}
