import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { isApplePlatform } from "../../utils/shortcut.js";
import Harness from "./FindBar.test.svelte";

const mod = () => (isApplePlatform() ? { metaKey: true } : { ctrlKey: true });

const painted = new Map<string, Set<Range>>();
class FakeHighlight extends Set<Range> {}
const names = ["CSS", "Highlight"] as const;
const saved = names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)] as const);
beforeEach(() => {
	painted.clear();
	for (const [name, value] of [
		["CSS", { highlights: painted }],
		["Highlight", FakeHighlight],
	] as const)
		Object.defineProperty(globalThis, name, { configurable: true, value });
});
afterEach(() => {
	for (const [name, was] of saved) {
		if (was) Object.defineProperty(globalThis, name, was);
		else delete (globalThis as unknown as Record<string, unknown>)[name];
	}
});
const texts = (name: string) => [...(painted.get(name) ?? [])].map(String);

// #2353
describe("FindBar (#2353)", () => {
	const setup = () => {
		const jumps: unknown[] = [];
		let escaped = 0;
		const { container } = render(Harness, {
			onjump: (k: unknown) => jumps.push(k),
			onescape: () => escaped++,
		} as never);
		const log = container.querySelector("[role=log]") as HTMLElement;
		const field = () => container.querySelector("input") as HTMLInputElement;
		const count = () => container.querySelector(".ca-find__count")?.textContent;
		return { container, log, field, count, jumps, escaped: () => escaped };
	};

	it("Mod+F inside the container opens it; elsewhere it is the browser's", async () => {
		const s = setup();
		await press(document.body, "f", mod());
		expect(s.field()).toBeNull();
		await press(s.log, "f", mod());
		await until(() => document.activeElement === s.field());
		expect(await checkA11y(s.container)).toHaveNoViolations();
	});

	it("counts unmounted rows, walks with Enter and highlights without touching the DOM", async () => {
		const s = setup();
		await press(s.log, "f", mod());
		const html = s.log.innerHTML;
		await fill(s.field(), "joao");
		await until(() => s.count() === "1 of 3");
		await until(() => texts("ca-find-current").length === 1);
		expect(texts("ca-find-current")).toEqual(["João"]);
		expect(s.log.innerHTML).toBe(html);
		await press(s.field(), "Enter");
		await until(() => s.count() === "2 of 3");
		await press(s.field(), "Enter", { shiftKey: true });
		await press(s.field(), "Enter", { shiftKey: true });
		expect(s.count()).toBe("3 of 3");
		expect(s.jumps).toEqual([1, 3, 1, 3]);
		await click(byRole(s.container, "button", { name: "Next match" }));
		expect(s.count()).toBe("1 of 3");
		await fill(s.field(), "zzz");
		await until(() => s.count() === "No results");
		expect(await checkA11y(s.container)).toHaveNoViolations();
	});

	it("Escape closes only the bar and clears the highlight", async () => {
		const s = setup();
		await press(s.log, "f", mod());
		await fill(s.field(), "joao");
		await until(() => texts("ca-find").length > 0 || texts("ca-find-current").length > 0);
		await press(s.field(), "Escape");
		expect(s.field()).toBeNull();
		expect(s.escaped()).toBe(0);
		expect([...texts("ca-find"), ...texts("ca-find-current")]).toEqual([]);
		expect(document.activeElement).toBe(s.log);
	});
});
