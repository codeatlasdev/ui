import { afterAll, beforeAll } from "bun:test";

const API = ["showPopover", "hidePopover"] as const;

/**
 * happy-dom has no Popover API. A test file that renders a floating layer (menu, popover, listbox, picker) calls this
 * at its top level: no-op `showPopover` / `hidePopover` for that file only, removed after it so no other file's
 * popovers start entering the layer stack. Placement and the top layer are browser facts, checked by hand.
 */
export function stubPopoverApi(): void {
	const proto = HTMLElement.prototype;
	const own = API.map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)] as const);
	// Defined for every file that asks, whatever another file left: the order of the files is not fixed.
	beforeAll(() => {
		for (const name of API)
			Object.defineProperty(proto, name, { configurable: true, writable: true, value: () => {} });
	});
	afterAll(() => {
		for (const [name, was] of own) {
			if (was) Object.defineProperty(proto, name, was);
			else Reflect.deleteProperty(proto, name);
		}
	});
}
