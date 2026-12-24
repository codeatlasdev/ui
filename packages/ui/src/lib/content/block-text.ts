// ─── The text a reader gets from blocks ────────────────────────────────────────

import { type Inline, parseInline } from "../markdown/inline.js";
import { type Block, type BlockDef, type BlockSet, type Field, MAX_DEPTH } from "./blocks.js";

const str = (v: unknown) => (typeof v === "string" ? v : "");

const flat = (nodes: Inline[]): string =>
	nodes
		.map((n) => (n.t === "text" || n.t === "code" ? n.v : n.t === "br" ? "\n" : flat(n.c)))
		.join("");

/** Plain text of an inline-Markdown source: what a reader sees. */
export const inlineText = (src: string): string => flat(parseInline(src));

export interface BlockLabels {
	/** Label of each callout tone, shown (and read) before its text. */
	callout: Readonly<Record<string, string>>;
}

type Schema = Readonly<Record<string, BlockDef>>;

function fieldText(
	field: Field,
	value: unknown,
	out: string[],
	schema: Schema,
	depth: number
): void {
	const push = (s: string) => {
		if (s) out.push(s);
	};
	const each = (v: unknown) => (Array.isArray(v) ? v : []);
	switch (field.kind) {
		case "text":
		case "short":
			push(inlineText(str(value)).trim());
			break;
		case "plain":
			if (!field.silent) push(str(value).trim());
			break;
		case "code":
			push(str(value));
			break;
		case "strings":
			for (const v of each(value)) push(inlineText(str(v)).trim());
			break;
		case "grid":
			for (const row of each(value)) for (const v of each(row)) push(inlineText(str(v)).trim());
			break;
		case "list":
			for (const it of each(value))
				for (const [name, f] of Object.entries(field.item))
					fieldText(f, (it as Record<string, unknown>)?.[name], out, schema, depth);
			break;
		case "object":
			for (const [name, f] of Object.entries(field.fields))
				fieldText(f, (value as Record<string, unknown>)?.[name], out, schema, depth);
			break;
		case "image":
			push(str(value));
			break;
		case "select":
			push(field.options.find((o) => o.value === value)?.label ?? "");
			break;
		case "blocks":
			if (depth < MAX_DEPTH)
				for (const b of each(value) as Block[])
					for (const [name, f] of Object.entries(
						(b && Object.hasOwn(schema, b.type) && schema[b.type]?.fields) || {}
					))
						fieldText(f, b[name], out, schema, depth + 1);
	}
}

/**
 * The text a reader gets from one block, in reading order: the same list the page and the PDF show, so
 * a test (or a search index) can compare them. An unknown type has none.
 */
export function blockText(
	block: Block,
	set: Pick<BlockSet<Readonly<Record<string, BlockDef>>>, "schema">,
	labels?: BlockLabels
): string[] {
	const def = Object.hasOwn(set.schema, block.type) ? set.schema[block.type] : undefined;
	if (!def) return [];
	const out: string[] = [];
	if (block.type === "callout" && labels) {
		const tone = str(block.tone);
		const label = Object.hasOwn(labels.callout, tone) ? labels.callout[tone] : "";
		if (label) out.push(label);
	}
	for (const [name, f] of Object.entries(def.fields)) fieldText(f, block[name], out, set.schema, 0);
	return out;
}
