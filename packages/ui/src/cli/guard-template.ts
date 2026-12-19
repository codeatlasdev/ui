import { svelteParser } from "./svelte-parse.ts";

/** Attributes whose string value is shown to people. */
const TEXT_ATTRS: Record<string, true> = {
	label: true,
	title: true,
	placeholder: true,
	description: true,
	alt: true,
	"aria-label": true,
	helperText: true,
	emptyText: true,
	confirmLabel: true,
	cancelLabel: true,
};

export interface TemplateNode {
	type: string;
	start: number;
	end: number;
	data?: string;
	name?: string;
	attributes?: { type: string; name?: string; start: number; value?: unknown }[];
	[key: string]: unknown;
}

export interface TemplateText {
	/** Where i18n-literal reports it: the text node, or the attribute it is the value of. */
	index: number;
	/** Offset of `data` in the file, for a line inside a multi-line text. */
	start: number;
	data: string;
	/** A whole text node, or the one plain string of an attribute (what i18n-literal reads). */
	whole: boolean;
}

/** Text a template shows: text nodes and the literal parts of text attributes; never `{…}` or script. */
export function templateText(src: string): TemplateText[] {
	const out: TemplateText[] = [];
	const ast = svelteParser.parse(src);
	const walk = (node: unknown) => {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const n of node) walk(n);
			return;
		}
		const n = node as TemplateNode;
		if (n.type === "Text" && n.data)
			out.push({ index: n.start, start: n.start, data: n.data, whole: true });
		if (n.type === "RegularElement" || n.type === "Component")
			for (const a of n.attributes ?? []) {
				if (a.type !== "Attribute" || !a.name || !(a.name in TEXT_ATTRS)) continue;
				const v = a.value;
				// A plain string attribute is `[Text]`; `label={t.save}` is an ExpressionTag;
				// `title="Novo {x}"` is `[Text, ExpressionTag]`, whose Text part is still shown.
				const nodes = (Array.isArray(v) ? v : []) as TemplateNode[];
				for (const t of nodes)
					if (t.type === "Text" && t.data)
						out.push({ index: a.start, start: t.start, data: t.data, whole: nodes.length === 1 });
			}
		for (const key of Object.keys(n)) {
			if (key === "parent" || key === "expression" || key === "attributes") continue;
			const v = n[key];
			if (v && typeof v === "object") walk(v);
		}
	};
	walk(ast.fragment);
	return out;
}

const SURFACES = new Set(["Card", "Surface"]);

/** Page layouts: a Card holding one is a page shown in a frame (a demo, a preview), not nesting. */
const PAGE_LAYOUTS = new Set(["PageShell", "PageFrame", "AppList", "AppForm", "AppSettings"]);
/** Page layouts that pad the page themselves, so inside a PageShell they need `embedded`. */
const PADDED_PAGES = new Set(["AppList", "AppForm", "AppSettings"]);

/**
 * Template findings that need the tree: a surface directly inside another, a Card anywhere inside a
 * Card with no page layout between them, and a padded page layout inside a PageShell without
 * `embedded`. Positions are the offending component's start.
 */
export function templateLayout(src: string): { nested: number[]; gutter: number[] } {
	const nested = new Set<number>();
	const gutter: number[] = [];
	const walk = (node: unknown, inCard: boolean, inShell: boolean) => {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const c of node) walk(c, inCard, inShell);
			return;
		}
		const n = node as TemplateNode;
		let card = inCard;
		let shell = inShell;
		if (n.type === "Component") {
			const name = n.name ?? "";
			if (SURFACES.has(name)) {
				const first = (n.fragment as { nodes: TemplateNode[] }).nodes.find(
					(c) => c.type !== "Text" || c.data?.trim()
				);
				if (first?.type === "Component" && SURFACES.has(first.name ?? "")) nested.add(first.start);
			}
			if (name === "Card" && inCard) nested.add(n.start);
			if (PADDED_PAGES.has(name) && inShell && !n.attributes?.some((a) => a.name === "embedded"))
				gutter.push(n.start);
			card = name === "Card" ? true : PAGE_LAYOUTS.has(name) ? false : inCard;
			shell = name === "PageShell" ? true : PADDED_PAGES.has(name) ? false : inShell;
		}
		for (const key of Object.keys(n)) {
			if (key === "parent" || key === "expression" || key === "attributes") continue;
			const v = n[key];
			if (v && typeof v === "object") walk(v, card, shell);
		}
	};
	walk(svelteParser.parse(src).fragment, false, false);
	return { nested: [...nested].sort((a, b) => a - b), gutter };
}
