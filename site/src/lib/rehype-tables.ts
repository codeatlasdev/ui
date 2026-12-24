/**
 * Markdown tables on a phone (#1738). The package styles a table in `.ca-prose`, and stacks a definition table
 * below 600px when its `.ca-table-wrap` has `data-reflow` and every cell a `data-label` (prose.css). Markdown
 * emits a bare `<table>`, so this HAST plugin of the site's Markdown processor (Sätteri) adds them:
 *
 * - every table goes in a `.ca-table-wrap` that is a named scroll region (`role="region"`, `tabindex="0"`, an
 *   `aria-label` from the heading above it, numbered when one heading has several tables);
 * - each body cell gets `data-label`, the text of its column's header;
 * - a table of 2 to 4 columns (a definition table: an identifier, then what it does) gets `data-reflow`; a wider
 *   one keeps scrolling sideways;
 * - a long code token is marked `data-wrap`, so it can break inside a cell.
 *
 * Tables already inside a `.ca-table-wrap` (written by hand) are left as they are. The entry is a factory, so
 * Sätteri builds the plugin once per document and the heading and the names start afresh on every page.
 */
import { LONG_CODE, SHORT_CHIP } from "./wrap-long-code.ts";

interface Node {
	type: string;
	tagName?: string;
	properties?: Record<string, unknown>;
	children?: Node[];
}
interface Ctx {
	textContent(node: Node): string;
	parent(node: Node): Node | undefined;
	setProperty(node: Node, key: string, value: unknown): void;
	wrapNode(node: Node, wrapper: Node): void;
}

const MAX_REFLOW_COLUMNS = 4;
const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"];

const childrenNamed = (n: Node | undefined, tag: string): Node[] =>
	(n?.children ?? []).filter((c) => c.type === "element" && c.tagName === tag);
const isWrap = (n: Node | undefined): boolean => {
	const c = n?.properties?.className;
	return Array.isArray(c) && c.includes("ca-table-wrap");
};

export const caTables = () => {
	let heading = "";
	const named = new Map<string, number>();
	const name = () => {
		const base = heading ? `${heading} table` : "Table";
		const n = (named.get(base) ?? 0) + 1;
		named.set(base, n);
		return n === 1 ? base : `${base} ${n}`;
	};
	return {
		name: "ca-tables",
		element: {
			filter: [...HEADINGS, "table", "code"],
			visit(node: Node, ctx: Ctx) {
				if (node.tagName === "code") {
					// Fenced blocks have a `pre` around them and are not marked: the CSS only reads cells.
					const { length } = ctx.textContent(node);
					if (length > LONG_CODE) ctx.setProperty(node, "dataWrap", "");
					if (length <= SHORT_CHIP) ctx.setProperty(node, "dataShort", "");
					return;
				}
				if (node.tagName !== "table") {
					heading = ctx.textContent(node).trim();
					return;
				}
				if (isWrap(ctx.parent(node))) return;
				const head = childrenNamed(childrenNamed(node, "thead")[0], "tr")[0];
				const names = childrenNamed(head, "th").map((th) => ctx.textContent(th).trim());
				for (const row of childrenNamed(childrenNamed(node, "tbody")[0], "tr"))
					childrenNamed(row, "td").forEach((td, i) => {
						if (names[i]) ctx.setProperty(td, "dataLabel", names[i]);
					});
				const reflow = names.length >= 2 && names.length <= MAX_REFLOW_COLUMNS;
				ctx.wrapNode(node, {
					type: "element",
					tagName: "div",
					properties: {
						className: ["ca-table-wrap"],
						role: "region",
						tabIndex: 0,
						ariaLabel: name(),
						...(reflow ? { dataReflow: "" } : {}),
					},
					children: [],
				});
			},
		},
	};
};
