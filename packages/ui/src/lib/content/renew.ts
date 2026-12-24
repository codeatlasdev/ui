// New ids for the child blocks of a duplicated block.
import { type Block, type BlockDef, newBlockId } from "./blocks.js";

/** Gives every child of `b` (a `blocks` field, or one inside a list) an id of its own, in place. */
export function renew(b: Block, schema: Readonly<Record<string, BlockDef>>): void {
	const children = (list: unknown) =>
		Array.isArray(list)
			? (list as Block[]).map((c) => {
					const copy = { ...c, id: newBlockId() };
					renew(copy, schema);
					return copy;
				})
			: list;
	for (const [k, f] of Object.entries(schema[b.type]?.fields ?? {})) {
		if (f.kind === "blocks") b[k] = children(b[k]);
		else if (f.kind === "list" && Array.isArray(b[k]))
			for (const item of b[k] as Record<string, unknown>[])
				for (const [s, sf] of Object.entries(f.item))
					if (sf.kind === "blocks") item[s] = children(item[s]);
	}
}
