import { afterEach, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Probe from "./DisplayOptionsProbe.test.svelte";
import type { DisplayOptionsState, UseDisplayOptionsConfig } from "./display-options.svelte.js";

// #1857: an app that kept its own view preference before adopting useDisplayOptions loses it, because the
// hook reads only `{ v, value }`. `migrate` reads the older format once and rewrites it.
type View = { layout: string; compact: boolean };
const KEY = "ca:t:view";

function open(config?: UseDisplayOptionsConfig<View>): DisplayOptionsState<View> {
	let state: DisplayOptionsState<View> | undefined;
	render(Probe, { config, onstate: (s: DisplayOptionsState<View>) => (state = s) });
	return state as DisplayOptionsState<View>;
}
const stored = () => JSON.parse(localStorage.getItem(KEY) as string);

afterEach(() => localStorage.clear());

describe("useDisplayOptions migrate (#1857)", () => {
	it("reads the app's own JSON as version 0 and rewrites it once", () => {
		localStorage.setItem(KEY, JSON.stringify({ view: "grid" }));
		const seen: [unknown, number][] = [];
		const state = open({
			migrate: (old, from) => {
				seen.push([old, from]);
				return { layout: (old as { view: string }).view };
			},
		});
		expect(seen).toEqual([[{ view: "grid" }, 0]]);
		expect(state.value).toEqual({ layout: "grid", compact: false });
		expect(stored()).toEqual({ v: 1, value: { layout: "grid", compact: false } });
		expect(open({ migrate: () => ({ layout: "never" }) }).value.layout).toBe("grid");
	});

	it("hands plain text to migrate", () => {
		localStorage.setItem(KEY, "grid");
		expect(open({ migrate: (old) => ({ layout: old }) }).value.layout).toBe("grid");
	});

	it("migrates an older version of its own envelope", () => {
		localStorage.setItem(KEY, JSON.stringify({ v: 1, value: { layout: "table", compact: true } }));
		const state = open({
			version: 2,
			migrate: (old, from) => (from === 1 ? { ...(old as View), layout: "grid" } : undefined),
		});
		expect(state.value).toEqual({ layout: "grid", compact: true });
		expect(stored()).toEqual({ v: 2, value: { layout: "grid", compact: true } });
	});

	it("without migrate, or when it throws, keeps the defaults and the stored value", () => {
		const legacy = JSON.stringify({ view: "grid" });
		localStorage.setItem(KEY, legacy);
		expect(open().value.layout).toBe("list");
		const boom = () => {
			throw new Error("bad");
		};
		expect(open({ migrate: boom }).value.layout).toBe("list");
		expect(localStorage.getItem(KEY)).toBe(legacy);
	});
});
