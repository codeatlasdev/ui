import { beforeAll, describe, expect, it, vi } from "bun:test";
import type { ThemeOptions } from "../integrations/head/theme-script.js";

const theme: ThemeOptions = {
	presets: [{ id: "brand", color: "#00afea" }],
	defaultPreset: "brand",
	defaultScheme: "light",
	defaultStyle: "flat",
};

// #1295: the first import of this graph pays the cold SSR transform (Svelte compiles the runes module), 3.7 s on
// Windows and over the 5 s test timeout under load. `vi.resetModules()` drops the module instances, not the
// transforms, so warming the graph here moves that cost out of the tests: each test still imports fresh modules.
beforeAll(async () => {
	await Promise.all([
		import("./color-scheme.svelte.js"),
		import("./theme-defaults.js"),
		import("../kit/theme-handle.js"),
	]);
	vi.resetModules();
}, 60_000);

describe("colorScheme on the server (#729)", () => {
	it("is the library built-ins until the app registers its theme", async () => {
		vi.resetModules();
		const { colorScheme } = await import("./color-scheme.svelte.js");
		expect(colorScheme.preset).toBe("amber");
		expect(colorScheme.preference).toBe("dark");
		expect(colorScheme.style).toBe("solid");
	});

	it("starts at the theme's defaultPreset/defaultScheme/defaultStyle after setThemeDefaults", async () => {
		vi.resetModules();
		const { setThemeDefaults } = await import("./theme-defaults.js");
		setThemeDefaults(theme);
		const { colorScheme } = await import("./color-scheme.svelte.js");
		expect(colorScheme.preset).toBe("brand");
		expect(colorScheme.preference).toBe("light");
		expect(colorScheme.resolved).toBe("light");
		expect(colorScheme.isDark).toBe(false);
		expect(colorScheme.style).toBe("flat");
		expect(colorScheme.presets).toContain("brand");
	});

	it("caThemeHandle registers the theme it was built with", async () => {
		vi.resetModules();
		const { caThemeHandle } = await import("../kit/theme-handle.js");
		caThemeHandle(theme);
		const { colorScheme } = await import("./color-scheme.svelte.js");
		expect(colorScheme.preset).toBe("brand");
	});

	it("the Astro middleware module registers the theme of the head module", async () => {
		vi.resetModules();
		await vi.doMock("virtual:codeatlas-ui/head", () => ({
			default: "<head-markup>",
			defaults: theme,
		}));
		// @ts-expect-error plain .js module without a declaration file
		await import("../integrations/astro/middleware.js");
		const { colorScheme } = await import("./color-scheme.svelte.js");
		expect(colorScheme.preset).toBe("brand");
		expect(colorScheme.style).toBe("flat");
		vi.doUnmock("virtual:codeatlas-ui/head");
	});
});
