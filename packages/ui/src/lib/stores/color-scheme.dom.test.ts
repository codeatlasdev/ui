import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ColorSchemeEffect from "./ColorSchemeEffect.test.svelte";
import { colorScheme } from "./color-scheme.svelte.js";

// #1880: the store's commands are commands, not reads. Called inside an `$effect` (syncing a host theme),
// a command that read the state it rewrites made the effect depend on it and loop
// (effect_update_depth_exceeded). Each one must run once and leave the effect alone.
describe("colorScheme commands inside an $effect", () => {
	afterEach(() => {
		colorScheme.setPreference("light");
		colorScheme.setPreset("amber");
		colorScheme.setStyle("solid");
	});

	const html = document.documentElement;
	const commands: [string, () => void, () => unknown, unknown][] = [
		[
			"setPreference",
			() => colorScheme.setPreference("dark"),
			() => html.classList.contains("dark"),
			true,
		],
		["toggle", () => colorScheme.toggle(), () => colorScheme.resolved, "dark"],
		["setPreset", () => colorScheme.setPreset("ocean"), () => html.dataset.preset, "ocean"],
		["setStyle", () => colorScheme.setStyle("glass"), () => html.dataset.style, "glass"],
		["init", () => colorScheme.init(), () => html.hasAttribute("data-ca-live"), true],
	];
	for (const [name, call, read, expected] of commands) {
		it(`${name} runs once and does not re-run the effect`, () => {
			let runs = 0;
			render(ColorSchemeEffect, {
				run: () => {
					runs++;
					call();
				},
			});
			expect(read()).toBe(expected);
			// Every piece of state changes afterwards: an effect that read any of it would run again.
			colorScheme.setPreference(colorScheme.resolved === "dark" ? "light" : "dark");
			colorScheme.setPreset("violet");
			colorScheme.setStyle("flat");
			flushSync();
			expect(runs).toBe(1);
		});
	}
});

// #2861: a filled button faded from one scheme to the other behind the page, and looked disabled halfway.
describe("turning the scheme", () => {
	const html = document.documentElement;
	const frame = () => new Promise(requestAnimationFrame);

	it("holds every transition until the new colours are painted, and only then", async () => {
		colorScheme.setPreference("light");
		await frame();
		await frame();
		colorScheme.setPreset("ocean");
		expect(html.classList.contains("ca-init")).toBe(false);
		colorScheme.setPreference("dark");
		expect(html.classList.contains("ca-init")).toBe(true);
		await frame();
		await frame();
		expect(html.classList.contains("ca-init")).toBe(false);
		colorScheme.setPreference("light");
		colorScheme.setPreset("amber");
	});
});
