import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { byRole, press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./ResizablePanels.test.svelte";

const panelSizes = (root: ParentNode) =>
	[...root.querySelectorAll<HTMLElement>(".ca-resizable__panel")].map((p) =>
		Number(p.style.getPropertyValue("--ca-panel-size"))
	);

describe("ResizablePanels controlled sizes (#1803)", () => {
	it("bind:sizes reports the start, applies a write and a reset, and stores nothing", async () => {
		const { container, exports } = render(Harness, {});
		flushSync();
		expect((exports.get as () => number[])()).toEqual([25, 50, 25]);
		(exports.set as (s: number[]) => void)([20, 50, 30]);
		flushSync();
		expect(panelSizes(container)).toEqual([20, 50, 30]);
		(exports.set as (s: number[]) => void)([25, 50, 25]);
		flushSync();
		expect(panelSizes(container)).toEqual([25, 50, 25]);
		// Without `persist` no layout is written (other keys are the theme's, from elsewhere in the suite).
		expect(Object.values(localStorage).filter((v) => String(v).includes('"editor"'))).toEqual([]);
	});

	it("a key press updates the bound sizes and reports every step and the settled layout", async () => {
		const onlayoutchange = mock();
		const onlayout = mock();
		const { container, exports } = render(Harness, { onlayoutchange, onlayout });
		flushSync();
		await press(byRole(container, "separator", { name: "Resize files" }), "ArrowRight");
		const after = (exports.get as () => number[])();
		expect(after[0]).toBeGreaterThan(25);
		expect(after[0] + after[1] + after[2]).toBeCloseTo(100);
		expect(onlayoutchange).toHaveBeenLastCalledWith(after.map((n) => Math.round(n * 100) / 100));
		expect(onlayout).toHaveBeenCalledTimes(1);
	});
});

describe("ResizablePanels start and panel changes", () => {
	it("keeps the sizes the app passes at the start", () => {
		const { container, exports } = render(Harness, { sizes: [20, 50, 30] });
		flushSync();
		expect(panelSizes(container)).toEqual([20, 50, 30]);
		expect((exports.get as () => number[])()).toEqual([20, 50, 30]);
	});

	it("restores a stored layout", () => {
		localStorage.setItem("ws-layout", JSON.stringify({ files: 40, editor: 40, terminal: 20 }));
		const { container } = render(Harness, { persist: "ws-layout" });
		flushSync();
		expect(panelSizes(container)).toEqual([40, 40, 20]);
		localStorage.removeItem("ws-layout");
	});

	it("shares the group again when a panel leaves and comes back", () => {
		const { container, exports } = render(Harness, {});
		flushSync();
		(exports.showTerminal as (show: boolean) => void)(false);
		flushSync();
		expect(panelSizes(container).map(Math.round)).toEqual([33, 67]);
		(exports.showTerminal as (show: boolean) => void)(true);
		flushSync();
		expect(panelSizes(container)).toEqual([25, 50, 25]);
	});
});
