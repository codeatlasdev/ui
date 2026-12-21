import { describe, expect, it } from "bun:test";
import { routesForChanged } from "../../src/cli/routes.ts";

// #1810: which routes of the app a change touches. A SvelteKit app and an Astro one, as files and their text.
const KIT: Record<string, string> = {
	"src/routes/+page.svelte": `<script>import Hero from "$lib/Hero.svelte";</script>`,
	"src/routes/+layout.svelte": "",
	"src/routes/x/+page.svelte": `<script>import Table from "$lib/table/Table.svelte";</script>`,
	"src/routes/(app)/orders/+page.svelte": `<script>import { cell } from "#lib/table/cell.ts";</script>`,
	"src/routes/(app)/orders/+page.ts": "",
	"src/routes/(app)/+layout.svelte": "",
	"src/routes/(app)/orders/[id]/+page.svelte": "",
	"src/lib/Hero.svelte": "",
	"src/lib/table/Table.svelte": `<script>import { cell } from "./cell.js";</script>`,
	"src/lib/table/cell.ts": "",
	"src/lib/unused.ts": "",
};
const kit = (changed: string[]) => routesForChanged(changed, Object.keys(KIT), (f) => KIT[f] ?? "");

describe("routesForChanged (#1810)", () => {
	it("maps a page to its route, groups left out", () => {
		expect(kit(["src/routes/x/+page.svelte"]).routes).toEqual(["/x"]);
		expect(kit(["src/routes/(app)/orders/+page.ts"]).routes).toEqual(["/orders"]);
		expect(kit(["src/routes/+page.svelte"]).routes).toEqual(["/"]);
	});

	it("maps a layout to the pages under it, a parameter route left out with a note", () => {
		expect(kit(["src/routes/(app)/+layout.svelte"])).toEqual({
			routes: ["/orders"],
			notes: [
				"src/routes/(app)/orders/[id]/+page.svelte has a parameter in its path: audit it with a real URL",
			],
		});
	});

	it("maps a component to the pages that import it, through $lib, #lib and relative imports", () => {
		expect(kit(["src/lib/table/cell.ts"]).routes).toEqual(["/orders", "/x"]);
		expect(kit(["src/lib/Hero.svelte"]).routes).toEqual(["/"]);
		expect(kit(["src/lib/unused.ts", "src/app.css"]).routes).toEqual([]);
	});

	it("maps an Astro page, index and partials included", () => {
		const astro: Record<string, string> = {
			"src/pages/index.astro": `---\nimport Nav from "../components/Nav.astro";\n---`,
			"src/pages/blog/index.mdx": "",
			"src/pages/about.astro": `---\nimport Nav from "../components/Nav.astro";\n---`,
			"src/pages/_draft.astro": "",
			"src/components/Nav.astro": "",
		};
		const r = (c: string[]) =>
			routesForChanged(c, Object.keys(astro), (f) => astro[f] ?? "").routes;
		expect(r(["src/components/Nav.astro"])).toEqual(["/", "/about"]);
		expect(r(["src/pages/blog/index.mdx", "src/pages/_draft.astro"])).toEqual(["/blog"]);
		// `trailingSlash: "always"` answers `/about` with a 404
		const slash = routesForChanged(
			["src/components/Nav.astro"],
			Object.keys(astro),
			(f) => astro[f] ?? "",
			true
		);
		expect(slash.routes).toEqual(["/", "/about/"]);
	});
});
