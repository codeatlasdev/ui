import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { tick } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SegmentedControl from "./SegmentedControl.svelte";

const items = [
	{ value: "none", label: "None" },
	{ value: "ten", label: "10%" },
	{ value: "loyal", label: "Loyal customer" },
];

// happy-dom has no layout: the test sets the widths and fires the size observers itself.
const observers: (() => void)[] = [];
const Real = globalThis.ResizeObserver;
beforeEach(() => {
	globalThis.ResizeObserver = class {
		#cb: () => void;
		constructor(cb: () => void) {
			this.#cb = cb;
			observers.push(cb);
		}
		observe() {}
		unobserve() {}
		disconnect() {
			observers.splice(observers.indexOf(this.#cb), 1);
		}
	} as unknown as typeof ResizeObserver;
});
afterEach(() => {
	globalThis.ResizeObserver = Real;
	observers.length = 0;
});

const size = (el: Element, props: Record<string, number>) => {
	for (const [k, v] of Object.entries(props))
		Object.defineProperty(el, k, { value: v, configurable: true });
};
const resize = async () => {
	for (const cb of [...observers]) cb();
	await tick();
};

// #1825: at 360px the strip scrolled and half-hid "Loyal customer"; overflow="stack" lays the options out as rows.
describe("SegmentedControl overflow=stack", () => {
	it("stacks the options when the strip does not fit, and back when it does", async () => {
		const screen = render(SegmentedControl, {
			items,
			overflow: "stack",
			"aria-label": "Discount",
		} as never);
		const root = screen.container.querySelector(".ca-seg") as HTMLElement;
		const parent = root.parentElement as HTMLElement;
		size(root, { scrollWidth: 420, clientWidth: 300 });
		size(parent, { clientWidth: 300 });
		await resize();
		expect(root.hasAttribute("data-stacked")).toBe(true);
		expect(screen.getAllByRole("radio")).toHaveLength(3);
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		size(parent, { clientWidth: 600 });
		await resize();
		expect(root.hasAttribute("data-stacked")).toBe(false);
	});

	it("keeps one value and the radio keys while stacked", async () => {
		let value = "none";
		const screen = render(SegmentedControl, {
			items,
			overflow: "stack",
			"aria-label": "Discount",
			onchange: (v: string) => (value = v),
		} as never);
		const root = screen.container.querySelector(".ca-seg") as HTMLElement;
		size(root, { scrollWidth: 420, clientWidth: 300 });
		size(root.parentElement as HTMLElement, { clientWidth: 300 });
		await resize();
		await click(screen.getByRole("radio", { name: "Loyal customer" }));
		expect(value).toBe("loyal");
		const loyal = screen.getByRole("radio", { name: "Loyal customer" });
		await press(loyal, "ArrowUp");
		expect(document.activeElement).toBe(screen.getByRole("radio", { name: "10%" }));
	});

	it("never stacks by default: the strip scrolls", async () => {
		const screen = render(SegmentedControl, { items, "aria-label": "Discount" } as never);
		const root = screen.container.querySelector(".ca-seg") as HTMLElement;
		size(root, { scrollWidth: 420, clientWidth: 300 });
		await resize();
		expect(root.hasAttribute("data-stacked")).toBe(false);
	});
});
