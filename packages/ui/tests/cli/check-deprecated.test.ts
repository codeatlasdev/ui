import { describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { checkSvelte } from "../../src/cli/check/tool.ts";
import { verdict } from "../../src/cli/check/verdict.ts";

// #2520: a deprecated component of the library is named, with the manifest's replacement.
const advice = "Use `<Flex>`.";
const catalog = buildCatalog({
	manifest: {
		components: [
			{ name: "Row", import: "@codeatlasdev/ui", props: [], snippets: [], deprecated: advice },
		],
		exports: [],
	},
	parts: { components: [] },
	packageExports: ["."],
});
const src = (from: string) =>
	`<script>import { Row as Line } from "${from}";</script>\n<Line>x</Line>`;
const run = (source: string) => checkSource("a.svelte", source, catalog, { guard: false });

describe("deprecated-component (#2520)", () => {
	it("warns with the replacement, and fails only with --strict", () => {
		const findings = run(src("@codeatlasdev/ui"));
		expect(findings).toMatchObject([
			{ rule: "deprecated-component", severity: "warn", fix: advice, source: { line: 2 } },
		]);
		const result = { files: ["a.svelte"], findings, errors: [] };
		expect(verdict(result, {}).code).toBe(0);
		expect(verdict(result, { strict: true }).code).toBe(2);
	});

	it("leaves a local component of the same name alone", () => {
		expect(run(src("./Row.svelte"))).toEqual([]);
		expect(run("<script>import Row from './Row.svelte';</script><Row />")).toEqual([]);
	});

	it("shows in check_svelte", () => {
		expect(checkSvelte({ source: src("@codeatlasdev/ui") }, catalog).text).toContain(
			"deprecated-component"
		);
	});
});
