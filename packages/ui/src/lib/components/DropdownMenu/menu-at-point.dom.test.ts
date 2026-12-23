import { describe, expect, it } from "bun:test";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { onLayerChange } from "../../primitives/layer-change.ts";
import type { LayerChange } from "../../primitives/layer.ts";
import LayerLog from "./LayerLog.test.svelte";
import Harness from "./MenuAtPoint.test.svelte";

stubPopoverApi();
const markers = () => [...document.querySelectorAll<HTMLElement>(".ca-dropdown__point")];

describe("a menu opened at a point (#2657)", () => {
	it("is anchored outside the pane it was opened in, which could move or clip it", async () => {
		const screen = render(Harness, { point: { x: 700, y: 350 } });
		expect(markers()).toHaveLength(1);
		expect(markers()[0].closest('[data-testid="pane"]')).toBeNull();
		expect(markers()[0].style.getPropertyValue("--ca-point-x")).toBe("700px");
		await screen.rerender({ point: null });
		expect(markers()).toHaveLength(0);
	});

	it("inline, stays in its container", () => {
		render(Harness, { point: { x: 10, y: 10 }, inline: true });
		expect(markers()[0].closest('[data-testid="pane"]')).not.toBeNull();
	});

	it("leaves nothing behind when its owner goes", () => {
		const screen = render(Harness, { point: { x: 1, y: 1 } });
		screen.unmount();
		expect(markers()).toHaveLength(0);
	});
});

describe("onLayerChange and a layer that moves (#2685)", () => {
	it("tells once, with the new rect, when an open menu goes to another point", async () => {
		const real = Element.prototype.getBoundingClientRect;
		// happy-dom lays nothing out: the menu is where the marker says.
		Element.prototype.getBoundingClientRect = function () {
			const x = Number.parseFloat(markers()[0]?.style.getPropertyValue("--ca-point-x") ?? "0");
			return new DOMRect(x, 0, 100, 50);
		};
		const seen: LayerChange[] = [];
		const stop = onLayerChange((c) => void seen.push(c));
		try {
			const screen = render(Harness, { point: { x: 500, y: 200 } });
			await frame();
			await frame();
			expect(seen.map((c) => c.layers[0]?.rect.x)).toEqual([500]);
			await screen.rerender({ point: { x: 300, y: 500 } });
			await frame();
			await frame();
			expect(seen.map((c) => c.layers[0]?.rect.x)).toEqual([500, 300]);
			window.dispatchEvent(new Event("scroll"));
			await frame();
			await frame();
			expect(seen).toHaveLength(2);
		} finally {
			stop();
			Element.prototype.getBoundingClientRect = real;
		}
	});
});

describe("a listener that keeps what it hears in $state", () => {
	it("does not become part of the effect that opened the layer", async () => {
		const { container, rerender } = render(LayerLog, { open: false });
		await rerender({ open: true });
		await frame();
		expect(container.querySelector("output")?.textContent).toBe("1");
	});
});
