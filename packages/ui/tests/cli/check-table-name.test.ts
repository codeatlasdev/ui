import { describe, expect, it } from "bun:test";
import type { Catalog } from "../../src/cli/check/catalog.ts";
import { unknownNameFix } from "../../src/cli/check/import-fix.ts";

describe("`Table` from the root (#2487)", () => {
	it("is answered with SimpleTable, not with the /table wrapper", () => {
		const catalog = {
			homes: new Map([["Table", ["@codeatlasdev/ui/table"]]]),
		} as unknown as Catalog;
		const fix = unknownNameFix("Table", "@codeatlasdev/ui", new Set(["SimpleTable"]), catalog);
		expect(fix).toContain('import { SimpleTable } from "@codeatlasdev/ui"');
	});
});
