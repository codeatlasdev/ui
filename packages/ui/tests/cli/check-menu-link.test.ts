import { describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";

// #2587: a menu entry that calls `goto` is not a link: no Cmd click, no address to copy.
const catalog = buildCatalog({
	manifest: {
		components: [
			{
				name: "DropdownMenuItem",
				import: "@codeatlasdev/ui",
				props: [
					{ name: "onclick", optional: true },
					{ name: "href", optional: true },
				],
				snippets: [{ name: "children", optional: true }],
			} as never,
		],
		exports: [],
	},
	parts: { components: [] },
	packageExports: ["."],
});
const found = (attributes: string) =>
	checkSource(
		"a.svelte",
		`<script>import { DropdownMenuItem } from "@codeatlasdev/ui";</script>\n<DropdownMenuItem ${attributes}>Open</DropdownMenuItem>`,
		catalog,
		{ guard: false }
	).map((f) => f.rule);

describe("menu-item-goto", () => {
	it.each([
		"onclick={() => goto('/orders/42')}",
		"onclick={() => goto(`/orders/${id}`)}",
		"onclick={async () => { await goto(resolve('/orders')); }}",
		"onclick={() => void goto(url)}",
	])("reports %s", (handler) => {
		expect(found(handler)).toEqual(["menu-item-goto"]);
	});

	it.each([
		"href='/orders/42'",
		"onclick={open}",
		"onclick={() => { save(); goto('/done'); }}",
		"onclick={() => goto('/a', { replaceState: true })}",
		"onclick={() => remove(id)}",
	])("leaves %s alone", (handler) => {
		expect(found(handler)).toEqual([]);
	});
});
