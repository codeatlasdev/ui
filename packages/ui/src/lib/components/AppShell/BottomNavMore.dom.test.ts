import { describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { dismissTopLayer, openLayers } from "../../primitives/layer.ts";
import BottomNav from "./BottomNav.svelte";
import { morePanel } from "./more-load.ts";

const modules = Array.from({ length: 7 }, (_, i) => ({
	id: `m${i}`,
	label: `Module ${i}`,
	icon: House,
	basePath: `/${i}`,
	items: [],
}));
const dialog = () => document.querySelector("dialog.ca-bottom-nav__dialog");

describe('BottomNav built-in "More" (#2851)', () => {
	it("is a history layer the bridge can close, handing focus back", async () => {
		const { container } = render(BottomNav, { modules });
		const more = [...container.querySelectorAll("button")].at(-1)!;
		more.focus(); // a real press focuses it, or the layer reads the press itself
		await click(more);
		await until(dialog);
		expect(openLayers().layers.map((l) => [l.kind, l.history])).toEqual([["modal", true]]);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		expect(dismissTopLayer()).toBe(true);
		flushSync();
		expect(dialog()).toBeNull();
		expect(openLayers().count).toBe(0);
		expect(document.activeElement).toBe(more);
	});

	it("gives every module a tab when the panel cannot load", async () => {
		const load = morePanel.load;
		morePanel.load = () => Promise.reject(new Error("offline"));
		const { container } = render(BottomNav, { modules });
		await click([...container.querySelectorAll("button")].at(-1)!);
		await until(() => container.querySelectorAll("nav button").length === 7);
		expect(document.querySelector("dialog")).toBeNull();
		morePanel.load = load;
	});
});
