/**
 * `touching-blocks` in the source (#2268): two labelled fields one after the other straight in a `Card`. The card lays
 * its content out with no gap, so each label sits on the field above. A card with `gap`, or with a `class` or a
 * `style` that may lay it out, is left to the audit, which measures the page.
 */
import { type CatalogComponent, PACKAGE } from "./catalog.ts";
import type { Report } from "./styling.ts";

/** A Svelte AST node, read loosely: only the fields this check needs. */
interface Tag {
	type: string;
	start: number;
	name?: string;
	data?: unknown;
	attributes?: Tag[];
	fragment?: { nodes: Tag[] };
}

const attribute = (n: Tag, name: string) =>
	n.attributes?.find((a) => a.name === name || (a.type === "BindDirective" && a.name === name));

/** Choices in a list are tight on purpose. */
const CHOICE = /^(?:Checkbox|Radio|Switch)/;

const isField = (n: Tag, componentOf: (n: Tag) => CatalogComponent | undefined) => {
	const component = componentOf(n);
	const props = new Set(component?.props.map((p) => p.name));
	return (
		!!component &&
		!CHOICE.test(component.name) &&
		props.has("label") &&
		(props.has("error") || props.has("helperText")) &&
		!!attribute(n, "label")
	);
};

/** Reports the second field of the first touching pair in `node`, when it is a `Card` that sets no layout. */
export function checkTouching(
	node: Tag,
	componentOf: (n: Tag) => CatalogComponent | undefined,
	report: Report
): void {
	const card = componentOf(node);
	if (card?.name !== "Card" || card.import !== PACKAGE) return;
	if (node.attributes?.some((a) => a.type === "SpreadAttribute")) return;
	if (["gap", "class", "style"].some((name) => attribute(node, name))) return;
	const children = (node.fragment?.nodes ?? []).filter(
		(n) => n.type !== "Comment" && !(n.type === "Text" && !String(n.data).trim())
	);
	const second = children.find(
		(n, i) => i > 0 && isField(n, componentOf) && isField(children[i - 1], componentOf)
	);
	if (second)
		report(
			"touching-blocks",
			second.start,
			"two fields straight in a `Card` with no `gap`: the label sits on the field above it",
			'Set `gap="md"` on the `Card`, or put the fields in a `FormSection`.'
		);
}
