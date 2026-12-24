import { describe, expect, it } from "bun:test";
import { chipMark, wrapLongCode } from "../../../../site/src/lib/wrap-long-code.ts";

// In a table only a long token may break mid-word: a short one split in two cannot be read.
describe("wrapLongCode", () => {
	it("marks a long token and leaves a short one whole", () => {
		expect(wrapLongCode("<code>undefined</code> or <code>(path: string) =&gt; void</code>")).toBe(
			"<code>undefined</code> or <code data-wrap>(path: string) =&gt; void</code>"
		);
	});

	it("counts an escaped character as one", () => {
		expect(wrapLongCode("<code>&lt;TabsList&gt;</code>")).toBe("<code>&lt;TabsList&gt;</code>");
	});
});

// In a sentence a short token stays on one line; a long one must wrap, or a phone scrolls sideways.
describe("chipMark", () => {
	it("marks only a token short enough to stay whole", () => {
		expect(chipMark("useForm()")).toBe(" data-short");
		// 200% text on a phone: this one is wider than a list item.
		expect(chipMark("migrate --from --to")).toBe("");
		expect(chipMark("bunx @codeatlasdev/ui migrate --from 4 --to 5")).toBe("");
	});
});
