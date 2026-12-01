// ─── Content blocks: schema, validation and the text a reader gets ─────────────────────────────
//
// A document is a list of blocks `{ id, type, ...fields }`. A set (`defineBlocks`) says which types exist and
// what each field is; the same description drives validation, the editor, the page and the PDF, so none of
// them can drift from the others. Text fields hold a small inline Markdown (bold, italic, code, link) and
// never HTML.

import { type Inline, parseInline } from "../markdown/parse.js";
import { markdownHref } from "../markdown/safe.js";

export type Field =
	| { kind: "text"; max?: number; required?: boolean; label?: string }
	| { kind: "short"; max?: number; required?: boolean; label?: string }
	/** `silent`: metadata the reader never sees (a code language), so it is not part of the text. */
	| { kind: "plain"; max?: number; required?: boolean; silent?: boolean; label?: string }
	| { kind: "code"; max?: number; required?: boolean; label?: string }
	| { kind: "url"; required?: boolean; absolute?: boolean; label?: string }
	| { kind: "color"; label?: string }
	| { kind: "enum"; options: readonly string[]; label?: string }
	| { kind: "bool"; label?: string }
	| { kind: "strings"; min?: number; max?: number; label?: string }
	/** `columnsFrom`: name of a `strings` field whose length is the number of columns (a table header). */
	| { kind: "grid"; columnsFrom?: string; label?: string }
	| {
			kind: "list";
			item: Readonly<Record<string, Field>>;
			min?: number;
			max?: number;
			label?: string;
	  };

export interface BlockDef {
	label?: string;
	fields: Readonly<Record<string, Field>>;
}

export type FieldValue<F> = F extends {
	kind: "text" | "short" | "plain" | "code" | "url" | "color";
}
	? string
	: F extends { kind: "enum"; options: readonly (infer O)[] }
		? O
		: F extends { kind: "bool" }
			? boolean
			: F extends { kind: "strings" }
				? string[]
				: F extends { kind: "grid" }
					? string[][]
					: F extends { kind: "list"; item: infer I extends Readonly<Record<string, Field>> }
						? { [K in keyof I]: FieldValue<I[K]> }[]
						: never;

export type BlockOf<S extends Readonly<Record<string, BlockDef>>> = {
	[T in keyof S & string]: { id: string; type: T } & {
		[K in keyof S[T]["fields"]]: FieldValue<S[T]["fields"][K]>;
	};
}[keyof S & string];

/** Any block of any schema. */
export type Block = { id: string; type: string; [field: string]: unknown };

export interface BlockIssue {
	/** Id of the block. */
	id: string;
	/** Position of the block in the document. */
	index: number;
	type: string;
	/** Dotted path of the field: `alt`, `items.2.text`. Empty for the block itself. */
	path: string;
	code:
		| "required"
		| "too-long"
		| "too-few"
		| "too-many"
		| "invalid-url"
		| "invalid-option"
		| "invalid-color"
		| "unknown-type";
	max?: number;
	min?: number;
}

export interface BlockSet<S extends Readonly<Record<string, BlockDef>>> {
	readonly schema: S;
	readonly types: readonly (keyof S & string)[];
	create<T extends keyof S & string>(type: T, id?: string): Extract<BlockOf<S>, { type: T }>;
	validate(blocks: readonly Block[]): BlockIssue[];
}

const MAX = { text: 4000, short: 300, plain: 300, code: 20000 } as const;

/** A new id for a block. */
export function newBlockId(): string {
	return globalThis.crypto?.randomUUID?.() ?? `b-${Math.random().toString(36).slice(2, 11)}`;
}

/** The empty value of a field: what a new block or a new list item starts with. */
export function emptyValue(field: Field): unknown {
	switch (field.kind) {
		case "enum":
			return field.options[0];
		case "bool":
			return false;
		case "strings":
		case "grid":
		case "list":
			return [];
		default:
			return "";
	}
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const isAbsolute = (v: string) => {
	try {
		return /^https?:$/.test(new URL(v).protocol);
	} catch {
		return false;
	}
};

type Report = (
	path: string,
	code: BlockIssue["code"],
	limit?: { max?: number; min?: number }
) => void;

function check(field: Field, value: unknown, path: string, report: Report): void {
	switch (field.kind) {
		case "text":
		case "short":
		case "plain":
		case "code": {
			const v = str(value);
			if (field.required && !v.trim()) report(path, "required");
			else if (v.length > (field.max ?? MAX[field.kind]))
				report(path, "too-long", { max: field.max ?? MAX[field.kind] });
			return;
		}
		case "url": {
			const v = str(value).trim();
			if (!v) {
				if (field.required) report(path, "required");
			} else if (field.absolute ? !isAbsolute(v) : markdownHref(v) === undefined) {
				report(path, "invalid-url");
			}
			return;
		}
		case "color":
			if (!/^#[0-9a-f]{6}$/i.test(str(value))) report(path, "invalid-color");
			return;
		case "enum":
			if (typeof value !== "string" || !field.options.includes(value))
				report(path, "invalid-option");
			return;
		case "bool":
			return;
		case "strings": {
			const items = Array.isArray(value) ? value : [];
			if (field.min !== undefined && items.length < field.min)
				report(path, "too-few", { min: field.min });
			if (field.max !== undefined && items.length > field.max)
				report(path, "too-many", { max: field.max });
			items.forEach((it, i) => {
				check({ kind: "short", required: true }, it, `${path}.${i}`, report);
			});
			return;
		}
		case "grid": {
			const rows = Array.isArray(value) ? value : [];
			rows.forEach((row, r) => {
				(Array.isArray(row) ? row : []).forEach((cell, c) => {
					check({ kind: "short" }, cell, `${path}.${r}.${c}`, report);
				});
			});
			return;
		}
		case "list": {
			const items = Array.isArray(value) ? value : [];
			if (field.min !== undefined && items.length < field.min)
				report(path, "too-few", { min: field.min });
			if (field.max !== undefined && items.length > field.max)
				report(path, "too-many", { max: field.max });
			items.forEach((it, i) => {
				for (const [name, f] of Object.entries(field.item))
					check(f, (it as Record<string, unknown>)?.[name], `${path}.${i}.${name}`, report);
			});
		}
	}
}

export function defineBlocks<const S extends Readonly<Record<string, BlockDef>>>(
	schema: S
): BlockSet<S> {
	return {
		schema,
		types: Object.keys(schema) as (keyof S & string)[],
		create(type, id = newBlockId()) {
			const fields = Object.fromEntries(
				Object.entries(schema[type].fields).map(([k, f]) => [k, emptyValue(f)])
			);
			return { id, type, ...fields } as never;
		},
		validate(blocks) {
			const issues: BlockIssue[] = [];
			blocks.forEach((b, index) => {
				const def = schema[b.type];
				const at = (
					path: string,
					code: BlockIssue["code"],
					limit?: { max?: number; min?: number }
				) => {
					issues.push({ id: b.id, index, type: b.type, path, code, ...limit });
				};
				if (!def) {
					at("", "unknown-type");
					return;
				}
				for (const [name, f] of Object.entries(def.fields)) check(f, b[name], name, at);
			});
			return issues;
		},
	};
}

const heading = { kind: "enum", options: ["2", "3"] } as const;
const url = { kind: "url", required: true } as const;

/** The 13 standard content blocks. */
export const contentBlocks = defineBlocks({
	heading: { fields: { level: heading, text: { kind: "short", required: true } } },
	paragraph: { fields: { text: { kind: "text", required: true } } },
	list: { fields: { ordered: { kind: "bool" }, items: { kind: "strings", min: 1 } } },
	checklist: {
		fields: {
			items: {
				kind: "list",
				min: 1,
				item: { text: { kind: "short", required: true }, done: { kind: "bool" } },
			},
		},
	},
	steps: {
		fields: {
			items: {
				kind: "list",
				min: 1,
				item: { title: { kind: "short", required: true }, body: { kind: "text" } },
			},
		},
	},
	callout: {
		fields: {
			tone: { kind: "enum", options: ["info", "tip", "warning", "safety"] },
			text: { kind: "text", required: true },
		},
	},
	code: {
		fields: { language: { kind: "plain", silent: true }, code: { kind: "code", required: true } },
	},
	image: {
		fields: { src: url, alt: { kind: "plain", required: true }, caption: { kind: "plain" } },
	},
	video: {
		fields: {
			src: url,
			title: { kind: "plain", required: true },
			poster: { kind: "url" },
			caption: { kind: "plain" },
		},
	},
	table: {
		fields: { header: { kind: "strings", min: 1 }, rows: { kind: "grid", columnsFrom: "header" } },
	},
	faq: {
		fields: {
			items: {
				kind: "list",
				min: 1,
				item: {
					question: { kind: "short", required: true },
					answer: { kind: "text", required: true },
				},
			},
		},
	},
	"download-file": {
		fields: { url, label: { kind: "short", required: true }, description: { kind: "plain" } },
	},
	"product-link": {
		fields: { url, label: { kind: "short", required: true }, description: { kind: "plain" } },
	},
});

export type ContentBlock = BlockOf<(typeof contentBlocks)["schema"]>;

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

function fieldText(field: Field, value: unknown, out: string[]): void {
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
					fieldText(f, (it as Record<string, unknown>)?.[name], out);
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
	const def = set.schema[block.type];
	if (!def) return [];
	const out: string[] = [];
	if (block.type === "callout" && labels) {
		const label = labels.callout[str(block.tone)];
		if (label) out.push(label);
	}
	for (const [name, f] of Object.entries(def.fields)) fieldText(f, block[name], out);
	return out;
}
