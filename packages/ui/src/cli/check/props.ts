/**
 * `unknown-prop` and `missing-prop`: what a tag passes to a component of the library, against its manifest entry.
 * A tag with a spread is judged for unknown names only: the spread may carry what is missing.
 */
import { isAttributeOf } from "./attributes.ts";
import type { Catalog, CatalogComponent } from "./catalog.ts";
import { nearest } from "./nearest.ts";
import type { Report } from "./styling.ts";

/** A Svelte AST node, read loosely: only the fields this check needs. */
interface Tag {
	type: string;
	start: number;
	name?: string;
	data?: unknown;
	value?: unknown;
	expression?: unknown;
	attributes?: Tag[];
	fragment?: { nodes: Tag[] };
}

const REACT_NAMES: Record<string, string> = { className: "class", htmlFor: "for" };

/** The tag a literal `as="form"` names; `null` for an `as` only the app knows. */
function asOf(node: Tag): string | null | undefined {
	const as = node.attributes?.find((a) => a.name === "as");
	if (!as) return undefined;
	const [text, ...more] = Array.isArray(as.value) ? (as.value as Tag[]) : [];
	return text?.type === "Text" && more.length === 0 ? String(text.data) : null;
}

const PARENT = /ComponentProps<typeof (\w+)>/;

/** The props a component takes from the one it extends (`Card` takes those of `Surface`), less the ones it omits. */
function inherited(component: CatalogComponent, catalog: Catalog): Set<string> {
	const name = component.extends?.match(PARENT)?.[1];
	const parent = name && [...catalog.components.values()].find((c) => c.name === name);
	if (!parent || parent === component) return new Set();
	const omitted = new Set(
		[...(component.extends ?? "").matchAll(/['"]([\w-]+)['"]/g)].map((m) => m[1])
	);
	const all = [
		...[...parent.props, ...parent.snippets].map((p) => p.name),
		...inherited(parent, catalog),
	];
	return new Set(all.filter((n) => !omitted.has(n)));
}

const names = (list: string[]) => list.map((n) => `\`${n}\``).join(", ");

export function checkProps(
	node: Tag,
	component: CatalogComponent,
	catalog: Catalog,
	report: Report
) {
	const props = new Set([...component.props, ...component.snippets].map((p) => p.name));
	props.add("children");
	const forwarded = component.rest ?? [];
	const as = asOf(node);
	const takes = (tag: string, name: string) =>
		tag !== "svelte:element"
			? isAttributeOf(tag, name)
			: as === null || isAttributeOf(as ?? tag, name);
	const accepts = (name: string) =>
		props.has(name) ||
		forwarded.some((tag) => takes(tag, name)) ||
		/^(?:aria-|data-)/.test(name) ||
		/^on[a-z]+$/.test(name) ||
		inherited(component, catalog).has(name);
	const flag = (name: string, offset: number) => {
		if (accepts(name)) return;
		const near = nearest(REACT_NAMES[name] ?? name, props);
		const hint = REACT_NAMES[name] && props.has(REACT_NAMES[name]) ? [REACT_NAMES[name]] : near;
		const list = [...props].filter((p) => p !== "children").slice(0, 12);
		const fix = hint.length
			? `Use ${hint.map((n) => `\`${n}\``).join(" or ")}.`
			: `\`${component.name}\` takes ${names(list)}${props.size > 13 ? ", ..." : ""} ; \`get_component\` lists them with their types${forwarded.length ? "" : ". It forwards no other attributes"}.`;
		report("unknown-prop", offset, `\`${component.name}\` has no prop \`${name}\``, fix);
	};

	const given = new Set<string>();
	const pass = (name: string | undefined, offset: number) => {
		if (!name || name === "this") return;
		given.add(name);
		flag(name, offset);
	};
	let spread = false;
	for (const a of node.attributes ?? []) {
		if (a.type === "SpreadAttribute") spread = true;
		else if (a.type === "Attribute" || a.type === "BindDirective") pass(a.name, a.start);
	}
	for (const child of node.fragment?.nodes ?? []) {
		if (child.type === "SnippetBlock")
			pass((child.expression as { name?: string } | undefined)?.name, child.start);
		else if (child.type !== "Comment" && !(child.type === "Text" && !String(child.data).trim()))
			given.add("children");
	}
	if (spread) return;
	const missing = [...component.props, ...component.snippets]
		.filter((p) => p.optional === false && !given.has(p.name))
		.map((p) => p.name);
	if (missing.length)
		report(
			"missing-prop",
			node.start,
			`\`${component.name}\` needs ${names(missing)}`,
			`Pass ${names(missing)}.`
		);
}
