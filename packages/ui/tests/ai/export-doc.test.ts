import { describe, expect, it } from "bun:test";
import { docExample } from "../../scripts/manifest/export-doc.ts";
import { exampleBlock } from "../../scripts/manifest/writers.ts";

describe("docExample (#1914)", () => {
	it("reads inline alternatives, one per line", () => {
		expect(
			docExample("/**\n * Press.\n * @example `<b {@attach p()}>` · `<b {@attach p(2)}>`\n */")
		).toBe("<b {@attach p()}>\n<b {@attach p(2)}>");
	});

	it("reads a fenced block with its indentation and stops at the next tag", () => {
		const block =
			"/**\n\t * Title.\n\t * @example\n\t * ```svelte\n\t * <script>\n\t *   run();\n\t * </script>\n\t * ```\n\t * @default 1\n\t */";
		expect(docExample(block)).toBe("<script>\n  run();\n</script>");
		expect(exampleBlock(docExample(block))[2]).toBe("```svelte");
	});

	it("is nothing without the tag", () => {
		expect(docExample("/** Only prose with `code`. */")).toBeUndefined();
		expect(exampleBlock(undefined)).toEqual([]);
	});
});
