// `hand-format` (#2743): a column of money in a `SimpleTable` that starts at the left.
import type { Report } from "../styling.ts";
import { type ComponentOf, isText, type Node, walk } from "./tree.ts";

const MONEY = /^-?\s*(?:R\$|US\$|\$|€|£|¥)\s*-?\d[\d.,]*$/;

const attributeText = (cell: Node, name: string) => {
	const a = (cell.attributes as Node[]).find((x) => x.name === name);
	if (!a) return undefined;
	return Array.isArray(a.value) ? a.value.map((v: Node) => v.data ?? "{}").join("") : "{}";
};

const contentOf = (cell: Node) =>
	(cell.fragment.nodes as Node[]).filter(
		(c) => c.type !== "Comment" && (c.type !== "Text" || isText(c))
	);

function isMoney(cell: Node) {
	const [only, ...more] = contentOf(cell);
	if (!only || more.length) return false;
	if (only.type === "Text") return MONEY.test(String(only.data).trim());
	const call = only.type === "ExpressionTag" ? (only.expression as Node) : undefined;
	if (call?.type !== "CallExpression") return false;
	const callee = call.callee as Node;
	return (callee.name ?? callee.property?.name) === "formatCurrency";
}

interface Cell {
	node: Node;
	each: boolean;
}

/** The rows of one table by column: header cells and body cells. */
function columnsOf(table: Node, componentOf: ComponentOf) {
	const head: Node[] = [];
	const body: Cell[][] = [];
	walk(table.fragment, (row, above) => {
		const library = componentOf(row)?.name;
		if (library !== "TableRow" && !(row.type === "RegularElement" && row.name === "tr")) return;
		if (above.some((a) => a.name === "tfoot")) return false;
		const cells = (row.fragment.nodes as Node[]).filter(
			(c) => c.type !== "Comment" && (c.type !== "Text" || isText(c))
		);
		// Cells made by a block cannot be placed, and a `colspan` row is not one of the columns.
		const placed = cells.every(
			(c) =>
				(c.name === "td" || c.name === "th" || componentOf(c)?.name === "TableSortHeader") &&
				attributeText(c, "colspan") === undefined
		);
		if (!placed) return false;
		const header = above.some((a) => a.name === "thead") || cells.every((c) => c.name !== "td");
		const each = above.some((a) => a.type === "EachBlock");
		cells.forEach((node, i) => {
			if (header) head[i] = node;
			else (body[i] ??= []).push({ node, each });
		});
		return false;
	});
	return { head, body };
}

/** `undefined` for a cell the app styles itself, else whether it ends the column. */
function alignment(cell: Node): boolean | undefined {
	const names = attributeText(cell, "class")?.split(/\s+/) ?? [];
	if (names.includes("num") || attributeText(cell, "align") === "end") return true;
	return names.length || attributeText(cell, "style") !== undefined ? undefined : false;
}

export function checkMoneyColumns(
	fragment: Node,
	src: string,
	componentOf: ComponentOf,
	report: Report
) {
	walk(fragment, (table) => {
		if (componentOf(table)?.name !== "SimpleTable") return;
		const { head, body } = columnsOf(table, componentOf);
		body.forEach((cells, i) => {
			const th = head[i];
			// A column the app styles itself is its own business, cell by cell.
			if (th && alignment(th) === undefined) return;
			const own = cells.filter((c) => alignment(c.node) !== undefined);
			if (!own.some((c) => c.each) && own.length < 2) return;
			if (!own.every((c) => isMoney(c.node))) return;
			const left = [...(th ? [th] : []), ...own.map((c) => c.node)].find((c) => !alignment(c));
			if (!left) return;
			const nodes = th ? contentOf(th) : [];
			const title = nodes.length
				? src.slice(nodes[0].start, (nodes.at(-1) as any).end).trim()
				: String(i + 1);
			report(
				"hand-format",
				left.start,
				`Column "${title}" holds money and starts at the left`,
				'add class="num" to its <th> and every <td>.'
			);
		});
	});
}
