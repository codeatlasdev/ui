import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * #506: templates are what AIs copy. A tile row that a public component already lays out
 * (`KpiGrid`, `Grid columns`) must not be rebuilt with a `:global(...)` rule on the Grid. Unequal columns (`2fr 1fr`)
 * are a class of the page, as `Grid` documents.
 */
const TEMPLATES = join(import.meta.dir, "../../../../site/src/templates");

describe("templates use the public layout API", () => {
	const files = [...new Bun.Glob("**/*.svelte").scanSync(TEMPLATES)].sort();

	it("no template writes a row of equal tiles by hand", () => {
		expect(files).toContain(join("_shared", "BillingScreen.svelte"));
		const own = files.filter((f) =>
			/:global\([^)]*\)\s*\{[^}]*repeat\(auto-|grid-auto-180/.test(
				readFileSync(join(TEMPLATES, f), "utf8")
			)
		);
		expect(own).toEqual([]);
	});
});
