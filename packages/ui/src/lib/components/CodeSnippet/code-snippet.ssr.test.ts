import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import CodeSnippet from "./CodeSnippet.svelte";

// #2597: two snippets on a setup screen were both "Copy code".
describe("CodeSnippet title", () => {
	it("names the block and the copy button, unless copyLabel does", () => {
		const titled = render(CodeSnippet, { props: { code: "bun i", title: "Terminal" } }).body;
		expect(titled).toContain('role="region"');
		expect(titled).toContain('aria-label="Copy Terminal"');
		const named = render(CodeSnippet, {
			props: { code: "bun i", title: "Terminal", copyLabel: "Copy install command" },
		}).body;
		expect(named).toContain('aria-label="Copy install command"');
	});
});
