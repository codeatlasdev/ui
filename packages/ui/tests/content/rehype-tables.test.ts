import { describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import { createSatteriMarkdownProcessor } from "../../../../site/node_modules/@astrojs/markdown-satteri/dist/index.js";
import { caTables } from "../../../../site/src/lib/rehype-tables.ts";

// A window of its own: registering happy-dom globally replaces the `Response` and `Blob` Sätteri needs.
const { DOMParser } = new Window();

// #1738: Markdown tables on the docs site get the package's phone layout (`.ca-table-wrap[data-reflow]` and a
// `data-label` per cell) and a named scroll region. Rendered by the site's own Markdown processor (Sätteri).

const render = async (md: string) => {
	const processor = await createSatteriMarkdownProcessor({ hastPlugins: [caTables] });
	const { code } = await processor.render(md);
	const doc = new DOMParser().parseFromString(code, "text/html");
	return [...doc.querySelectorAll(".ca-table-wrap")];
};

describe("caTables (#1738)", () => {
	it("wraps a definition table in a named region that reflows, each cell labelled by its column", async () => {
		const [wrap, ...rest] = await render(
			"## Flags\n\n| Flag | Does |\n| --- | --- |\n| `--agents` | Wires the agents it finds. |\n"
		);
		expect(rest).toEqual([]);
		expect(wrap?.getAttribute("role")).toBe("region");
		expect(wrap?.getAttribute("tabindex")).toBe("0");
		expect(wrap?.getAttribute("aria-label")).toBe("Flags table");
		expect(wrap?.hasAttribute("data-reflow")).toBe(true);
		const labels = [...(wrap?.querySelectorAll("tbody td") ?? [])].map((td) =>
			td.getAttribute("data-label")
		);
		expect(labels).toEqual(["Flag", "Does"]);
	});

	it("keeps a 5-column table scrolling, and numbers two tables under one heading", async () => {
		const five = "| A | B | C | D | E |\n| - | - | - | - | - |\n| 1 | 2 | 3 | 4 | 5 |\n";
		const two = "| P | T |\n| - | - |\n| x | y |\n";
		const [a, b] = await render(`## Props\n\n${five}\n${two}`);
		expect(a?.hasAttribute("data-reflow")).toBe(false);
		expect(a?.getAttribute("aria-label")).toBe("Props table");
		expect(b?.getAttribute("aria-label")).toBe("Props table 2");
	});

	it("starts every document afresh: a table before any heading is just Table", async () => {
		await render("## Earlier page\n\n| P | T |\n| - | - |\n| x | y |\n");
		const [wrap] = await render("| P | T |\n| - | - |\n| x | y |\n");
		expect(wrap?.getAttribute("aria-label")).toBe("Table");
	});

	it("lets only a long token in a cell break mid-word", async () => {
		const [wrap] = await render("| A | B |\n| - | - |\n| `undefined` | `onPanelOpenChange` |\n");
		const marked = [...(wrap?.querySelectorAll("code[data-wrap]") ?? [])].map((c) => c.textContent);
		expect(marked).toEqual(["onPanelOpenChange"]);
	});
});
