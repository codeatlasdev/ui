import { describe, expect, it } from "bun:test";
import { outline, parsePolicy } from "../../src/lib/components/PolicyGate/policy.ts";

// #1164: the policy arrives as plain text; it becomes blocks, never HTML.
describe("parsePolicy (#1164)", () => {
	it("splits headings, paragraphs and lists on blank lines", () => {
		expect(
			parsePolicy("# Terms\n\nBe kind.\nBe honest.\n\n- one\n- two\n\n### Fine print\n\nEnd")
		).toEqual([
			{ type: "heading", level: 1, text: "Terms" },
			{ type: "paragraph", text: "Be kind. Be honest." },
			{ type: "list", items: ["one", "two"] },
			{ type: "heading", level: 3, text: "Fine print" },
			{ type: "paragraph", text: "End" },
		]);
	});

	it("keeps markup as text and ignores empty input", () => {
		expect(parsePolicy("<script>x</script>")).toEqual([
			{ type: "paragraph", text: "<script>x</script>" },
		]);
		expect(parsePolicy("  \n\n ")).toEqual([]);
	});

	it("outline puts the first heading under the modal's h2 and never skips a level", () => {
		const heads = (t: string) =>
			outline(parsePolicy(t)).map((b) => (b.type === "heading" ? b.level : 0));
		expect(heads("## A\n\ntext\n\n## B")).toEqual([3, 0, 3]);
		expect(heads("# A\n\n#### B\n\n## C")).toEqual([3, 4, 4]);
		expect(heads("no headings")).toEqual([0]);
	});
});
