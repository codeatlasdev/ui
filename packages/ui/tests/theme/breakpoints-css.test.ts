import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BREAKPOINTS, mediaUp } from "../../src/lib/components/Layout/breakpoints.ts";

// #916: the scale in CSS, from the same source as the TypeScript constant.
describe("styles/breakpoints.css (#916)", () => {
	const css = readFileSync(join(import.meta.dir, "../../src/lib/styles/breakpoints.css"), "utf8");
	it("declares one custom media per breakpoint, from breakpoints.ts", () => {
		for (const [name, px] of Object.entries(BREAKPOINTS)) {
			expect(css).toContain(`@custom-media --ca-${name} (min-width: ${px}px);`);
			expect(css).toContain(`@custom-media --ca-below-${name} (max-width: ${px - 0.02}px);`);
		}
	});

	it("the static blocks' script writes the md step out as mediaUp gives it (#1687)", () => {
		const src = readFileSync(join(import.meta.dir, "../../src/lib/static/enhance.ts"), "utf8");
		expect(src).toContain(`const DESKTOP = "${mediaUp("md")}";`);
	});
});
