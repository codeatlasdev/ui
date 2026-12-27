// `unnamed-control` (#2837), `icon-child` (#2543) and `unsafe-key` (#2505). Each is silent when the source cannot tell.
import type { CatalogComponent } from "../catalog.ts";
import type { Report } from "../styling.ts";
import { isFixed } from "./declarations.ts";
import { type ComponentOf, isText, type Node, walk } from "./tree.ts";

const NAMES = /^(label|ariaLabel|aria-label|aria-labelledby|ariaLabelledby|id|title)$/;
/** Components that name the control they hold. */
const LABELLERS = new Set(["Field", "FormRow", "SettingItem", "Label", "InputGroup"]);

function checkControl(node: Node, above: Node[], component: CatalogComponent, report: Report) {
	// The fields of the library: a `label` with no default and a `hideLabel`. `IconButton` requires its `aria-label`
	// (`missing-prop`).
	const has = (name: string) => component.props.find((p) => p.name === name);
	const label = has("label");
	if (!label || !has("hideLabel") || label.optional === false || label.default) return;
	const named = (node.attributes as Node[]).some(
		(a) => a.type === "SpreadAttribute" || NAMES.test(a.name ?? "")
	);
	if (named) return;
	if (
		node.fragment.nodes.some((c: Node) => c.type !== "Comment" && (c.type !== "Text" || isText(c)))
	)
		return;
	if (
		above.some((a) => (a.type === "Component" && LABELLERS.has(a.name ?? "")) || a.name === "label")
	)
		return;
	report(
		"unnamed-control",
		node.start,
		`\`${component.name}\` has no accessible name`,
		`Add \`label="..."\` to \`<${node.name}>\`, with \`hideLabel\` when it must not show.`
	);
}

/** The snippet for an icon before the label and, when there is one, after it (#3077). */
const ICON_SLOTS: Record<string, { before: string; after?: string }> = {
	Button: { before: "leading", after: "trailing" },
	TabsTrigger: { before: "icon" },
	DropdownMenuItem: { before: "icon" },
	DropdownMenuSubTrigger: { before: "icon" },
};

const WRAPPERS = new Set(["span", "i", "div"]);
const shown = (node: Node) =>
	(node.fragment.nodes as Node[]).filter(
		(c) => c.type !== "Comment" && c.type !== "SnippetBlock" && (c.type !== "Text" || isText(c))
	);

/** An icon component, an `<svg>` or `<img>`, or a wrapper that holds nothing else. */
function isIcon(c: Node, icons: ReadonlySet<string>): boolean {
	if (c.type === "Component") return icons.has(c.name ?? "") || c.name === "Icon";
	if (c.type !== "RegularElement") return false;
	if (c.name === "svg" || c.name === "img") return true;
	const inside = WRAPPERS.has(c.name ?? "") ? shown(c) : [];
	return inside.length === 1 && isIcon(inside[0], icons);
}

function checkIconChild(
	node: Node,
	name: string,
	src: string,
	icons: ReadonlySet<string>,
	report: Report
) {
	const slots = ICON_SLOTS[name];
	if (!slots) return;
	const nodes = shown(node);
	const icon = nodes.findIndex((c) => isIcon(c, icons));
	const text = nodes.findIndex((c) => c.type === "Text" || c.type === "ExpressionTag");
	if (icon < 0 || text < 0) return;
	const slot = icon < text ? slots.before : (slots.after ?? slots.before);
	const { start, end } = nodes[icon] as unknown as { start: number; end: number };
	// Moved by `--fix` only when it keeps its side and the slot is free: the rest is a person's call.
	const taken =
		(node.attributes as Node[]).some((a) => a.name === slot || a.type === "SpreadAttribute") ||
		(node.fragment.nodes as Node[]).some(
			(c) => c.type === "SnippetBlock" && (c.expression as { name?: string }).name === slot
		) ||
		nodes.filter((c) => isIcon(c, icons) && nodes.indexOf(c) < text === icon < text).length > 1;
	const keepsSide = icon < text || slots.after !== undefined;
	const markup = src.slice(start, end);
	report(
		"icon-child",
		start,
		`\`<${name}>\` has an icon as a child`,
		`Move it to \`{#snippet ${slot}()}${markup.length > 60 ? "…" : markup}{/snippet}\` (\`check --fix\` does it).`,
		undefined,
		taken || !keepsSide
			? undefined
			: { start, end, text: `{#snippet ${slot}()}${markup}{/snippet}` }
	);
}

const DISPLAY_TEXT = /^(label|name|title|text|description|date)$/;

function checkKey(node: Node, fixed: Set<string>, report: Report, src: string) {
	const list = node.expression as Node;
	// An item of a list written by hand is one too: `{#each GROUPS as g}{#each g.items as i (i.name)}`.
	if (isFixed(list, fixed)) {
		if (node.context?.type === "Identifier") fixed.add(node.context.name!);
		return;
	}
	const key = node.key as Node | undefined;
	if (!key) return;
	const last = key.type === "MemberExpression" && !key.computed ? key.property : key;
	if (last?.type !== "Identifier" || !DISPLAY_TEXT.test(last.name)) return;
	const item = node.context?.type === "Identifier" ? node.context.name : "item";
	const of = src.slice((list as any).start, (list as any).end);
	report(
		"unsafe-key",
		key.start,
		`key \`${src.slice(key.start, (key as any).end)}\` is a display text and can repeat; a repeated key throws and removes the screen`,
		`Use the id of the row, \`{#each ${of} as ${item} (${item}.id)}\`, or the index: \`{#each ${of} as ${item}, i (i)}\`.`
	);
}

/** Markup checks; `icons` are the local names imported from an icon set, `fixed` the arrays written in the file. */
export function checkAuthoredMarkup(
	fragment: Node,
	src: string,
	componentOf: ComponentOf,
	icons: ReadonlySet<string>,
	fixed: Set<string>,
	report: Report
) {
	walk(fragment, (node, above) => {
		if (node.type === "EachBlock") checkKey(node, fixed, report, src);
		const component = componentOf(node);
		if (!component) return;
		checkControl(node, above, component, report);
		checkIconChild(node, component.name, src, icons, report);
	});
}
