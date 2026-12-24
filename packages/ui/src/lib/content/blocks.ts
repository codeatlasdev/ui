// ─── Content blocks: schema, validation and the text a reader gets ─────────────────────────────
//
// A document is a list of blocks `{ id, type, ...fields }`. A set (`defineBlocks`) says which types exist and
// what each field is; the same description drives validation, the editor, the page and the PDF, so none of
// them can drift from the others. Text fields hold a small inline Markdown (bold, italic, code, link) and
// never HTML.

import { check } from "./block-check.js";
import type { Block, BlockDef, BlockIssue, BlockOf, BlockSet, Field } from "./block-types.js";

export { isVariableUrl } from "./block-check.js";
export type {
	Block,
	BlockDef,
	BlockIssue,
	BlockOf,
	BlockSet,
	Field,
	FieldValue,
} from "./block-types.js";

/** How deep `blocks` fields are read: a saved document is untrusted. */
export const MAX_DEPTH = 8;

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
		case "number":
			return String(field.default ?? "");
		case "strings":
		case "grid":
		case "blocks":
			return [];
		case "list":
			return Array.from({ length: field.start ?? 0 }, () => emptyFields(field.item));
		case "object":
			return emptyFields(field.fields);
		case "select":
			return field.options[0]?.value ?? "";
		default:
			return "";
	}
}

/** The empty value of every field of `fields`. */
export const emptyFields = (fields: Readonly<Record<string, Field>>): Record<string, unknown> =>
	Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, emptyValue(f)]));

export function defineBlocks<const S extends Readonly<Record<string, BlockDef>>>(
	schema: S
): BlockSet<S> {
	return {
		schema,
		types: Object.keys(schema) as (keyof S & string)[],
		create(type, id = newBlockId()) {
			return { id, type, ...emptyFields(schema[type].fields) } as never;
		},
		validate(blocks) {
			const issues: BlockIssue[] = [];
			const walk = (list: unknown, outer: number | undefined, depth: number) => {
				if (!Array.isArray(list) || depth > MAX_DEPTH) return;
				list.forEach((b: Block, i) => {
					if (!b) return;
					const index = outer ?? i;
					const def = Object.hasOwn(schema, b.type) ? schema[b.type] : undefined;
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
					for (const [name, f] of Object.entries(def.fields))
						check(f, b[name], name, at, (inner) => walk(inner, index, depth + 1));
				});
			};
			walk(blocks, undefined, 0);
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

export { type BlockLabels, blockText, inlineText } from "./block-text.js";
