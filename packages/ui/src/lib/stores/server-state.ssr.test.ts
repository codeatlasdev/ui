import { describe, expect, it } from "bun:test";
import { colorScheme } from "./color-scheme.svelte.js";
import { density } from "./density.svelte.js";
import { hotkeys } from "./hotkeys.svelte.js";
import { perf } from "./perf.svelte.js";
import { toast } from "./toast.svelte.js";
import { transparency } from "./transparency.svelte.js";

// One server process renders every visitor: what one request puts in a module store, the next one reads.
describe("module stores on the server", () => {
	it("queues no toast", () => {
		toast.error("Ana's order failed");
		void toast.promise(Promise.resolve(1), { loading: "Ana", success: "ok", error: "no" });
		expect(toast.items).toEqual([]);
	});

	it("registers no hotkey or scope", () => {
		hotkeys.register({ keys: "g o", description: "Open Ana's order", handler() {} });
		hotkeys.pushScope("ana");
		expect([hotkeys.list, hotkeys.scopes]).toEqual([[], ["global"]]);
	});

	it("keeps no visitor's colour scheme or performance choice", () => {
		const before = [colorScheme.preference, colorScheme.preset, colorScheme.style, perf.preference];
		colorScheme.setPreference("light");
		colorScheme.setPreset("violet");
		colorScheme.setStyle("glass");
		perf.set("low");
		expect([
			colorScheme.preference,
			colorScheme.preset,
			colorScheme.style,
			perf.preference,
		]).toEqual(before);
	});

	it("keeps no visitor's density or transparency", () => {
		density.setPreference("compact");
		transparency.set(true);
		expect([density.preference, transparency.preference]).toEqual(["comfortable", "system"]);
	});
});
