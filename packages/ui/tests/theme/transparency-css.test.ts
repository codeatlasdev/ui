import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { TRANSPARENCY_CSS, transparencyCss } from "../../scripts/build-transparency.ts";

describe("styles/transparency.css (#2588)", () => {
	it("is up to date with the OS blocks it is made from (bun run regenerate)", () => {
		expect(readFileSync(TRANSPARENCY_CSS, "utf8")).toBe(transparencyCss());
	});
});
