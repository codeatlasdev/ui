import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BARREL, iconFiles, rewriteIconImports } from "../scripts/deep-icon-imports.ts";

// The published package imports each icon by its own path (#1881): `@lucide/svelte`'s barrel also exports every icon
// as a namespace, so one barrel import made a consumer's dependency pre-bundle compile all ~2000 icons.
const files = iconFiles();

describe("deep icon imports (#1881)", () => {
	it("maps names and deprecated aliases to the icon's own file", () => {
		expect(files.get("ChevronLeft")).toBe("chevron-left");
		expect(files.get("AlertTriangle")).toBe("alert-triangle");
		expect(files.size).toBeGreaterThan(1500);
	});

	it("rewrites a barrel import into one import per icon, on the same line", () => {
		const code = `import { tick } from "svelte";\nimport { ChevronLeft, AlertTriangle as Warn } from '@lucide/svelte';\nconst x = 1;`;
		expect(rewriteIconImports(code, files)).toBe(
			`import { tick } from "svelte";\nimport ChevronLeft from "@lucide/svelte/icons/chevron-left"; import Warn from "@lucide/svelte/icons/alert-triangle";\nconst x = 1;`
		);
	});

	it("fails on a name that is not an icon, so the barrel never comes back", () => {
		expect(() => rewriteIconImports(`import { Icon } from "@lucide/svelte";`, files)).toThrow(
			/Icon/
		);
	});

	const dist = join(import.meta.dir, "../dist");
	it.skipIf(!existsSync(join(dist, "index.js")))(
		"the built package never imports the barrel",
		() => {
			const offenders = readdirSync(dist, { recursive: true, encoding: "utf8" }).filter(
				(f) => /\.(js|svelte)$/.test(f) && BARREL.test(readFileSync(join(dist, f), "utf8"))
			);
			expect(offenders).toEqual([]);
		}
	);
});
