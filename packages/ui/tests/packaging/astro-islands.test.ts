import { describe, expect, it } from "bun:test";
import { componentFiles, ownIslandFiles } from "../../src/lib/integrations/astro/islands.ts";

const UI = "@codeatlasdev/ui";
const files = componentFiles(
	`export { default as Button } from "./components/Button/Button.svelte";
export { default as EmptyScene, EMPTY_SCENES } from "./components/EmptyState/EmptyScene.svelte";
export { announce } from "./stores/announce.js";`,
	"/app/node_modules/ui/dist/index.js"
);
const BUTTON = "/app/node_modules/ui/dist/components/Button/Button.svelte";
const island = (path: string, name: string) =>
	`"client:component-path": "${path}",\n\t\t"client:component-export": "${name}"`;
const component = (exportName: string) => ({
	exportName,
	localName: "X",
	specifier: UI,
	resolvedPath: UI,
});

describe("ownIslandFiles (#2771)", () => {
	it("moves an island and its record to the file of the component", () => {
		const own = ownIslandFiles(
			`${island(UI, "Button")} ${island("~/Card.svelte", "default")}`,
			{ hydratedComponents: [component("Button")], clientOnlyComponents: [] },
			new Map([[UI, files]])
		);
		expect(own?.code).toBe(`${island(BUTTON, "default")} ${island("~/Card.svelte", "default")}`);
		expect(own?.meta.hydratedComponents).toMatchObject([
			{ exportName: "default", resolvedPath: BUTTON },
		]);
	});

	it("keeps the entry for a name with no file of its own", () => {
		const both = ownIslandFiles(
			`${island(UI, "Button")} ${island(UI, "Other")}`,
			// MDX records every island as `*`.
			{ hydratedComponents: [component("*")], clientOnlyComponents: [] },
			new Map([[UI, files]])
		);
		expect(both?.meta.hydratedComponents.map((c) => c.resolvedPath)).toEqual([BUTTON, UI]);
		const none = { hydratedComponents: [component("Other")], clientOnlyComponents: [] };
		expect(ownIslandFiles(island(UI, "Other"), none, new Map([[UI, files]]))).toBeNull();
	});
});
