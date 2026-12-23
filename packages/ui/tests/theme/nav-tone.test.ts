import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { componentTokens } from "../../src/lib/theme/components.ts";

const shell = new URL("../../src/lib/components/AppShell/", import.meta.url);
// The rules that mark the current place.
const CURRENT = /(--active|data-current|__pip)[^{}]*\{([^}]*)\}/g;

describe("the current place", () => {
	it("uses a brand token only through the theme's switch", () => {
		for (const file of [
			"Rail.svelte",
			"PanelNavItem.svelte",
			"BottomNav.svelte",
			"SidebarNav.svelte",
			"top-nav.css",
		]) {
			for (const [, , body] of readFileSync(new URL(file, shell), "utf8").matchAll(CURRENT)) {
				for (const line of body.split(";").filter((l) => /--ca-(brand|glow)/.test(l)))
					expect(`${file}: ${line.trim()}`).toContain("--ca-nav-brand");
			}
		}
		expect(componentTokens({ shell: { tone: "brand" } })).toEqual({ "--ca-nav-brand": "100%" });
	});
});
