import { afterAll, describe, expect, it } from "bun:test";

// On the server (no `document`) the store must not read `localStorage`: Node 25+ defines the global and warns
// "localStorage is not available because --localstorage-file was not provided" on the first access, so every
// SSR app printed an ExperimentalWarning from the theme store (seen in the docs site's dev log).
const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
let reads = 0;
Object.defineProperty(globalThis, "localStorage", {
	configurable: true,
	get() {
		reads += 1;
		return undefined;
	},
});
afterAll(() => {
	if (original) Object.defineProperty(globalThis, "localStorage", original);
	else delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe("colorScheme on the server", () => {
	it("creates the store without touching localStorage", async () => {
		expect(typeof document).toBe("undefined");
		const { colorScheme } = await import("../../src/lib/stores/color-scheme.svelte.ts");
		colorScheme.setPreset(colorScheme.preset);
		expect(reads).toBe(0);
	});
});
