// What changed between two versions of a document: block by block, by id.
import type { Block } from "./blocks.js";
import { commonOrder } from "./common-order.js";

export type BlockChange = "same" | "added" | "removed" | "changed" | "moved";

export interface BlockDiffEntry {
	status: BlockChange;
	/** The block as it is now (for `removed`, as it was). */
	block: Block;
	/** The earlier version of a `changed` block. */
	before?: Block;
}

const same = (a: Block, b: Block) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Entries in the new order; a removed block stays where it was. Blocks kept in the longest common order are
 * `same` or `changed`; one that crossed the others is `moved` (or `changed` when it was edited too).
 */
export function diffBlocks(before: readonly Block[], after: readonly Block[]): BlockDiffEntry[] {
	const n = before.length;
	const m = after.length;
	const prior = new Map(before.map((b) => [b.id, b]));
	const kept = new Set(after.map((b) => b.id));
	const out: BlockDiffEntry[] = [];
	const edited = (b: Block, status: BlockChange): BlockDiffEntry => {
		const was = prior.get(b.id) as Block;
		return same(was, b) ? { status, block: b } : { status: "changed", block: b, before: was };
	};
	// The ends both versions share need no search.
	let head = 0;
	while (head < n && head < m && before[head].id === after[head].id) head++;
	let tail = 0;
	while (tail < n - head && tail < m - head && before[n - 1 - tail].id === after[m - 1 - tail].id)
		tail++;
	const ids = (blocks: readonly Block[]) =>
		blocks.slice(head, blocks.length - tail).map((b) => b.id);
	const pairs = commonOrder(ids(before), ids(after));
	const keptBefore = new Set(pairs.map(([i]) => head + i));
	const keptAfter = new Set(pairs.map(([, j]) => head + j));
	for (let i = 0; i < head; i++) out.push(edited(after[i], "same"));
	let i = head;
	let j = head;
	while (i < n - tail || j < m - tail) {
		if (keptBefore.has(i) && keptAfter.has(j)) {
			out.push(edited(after[j], "same"));
			i++;
			j++;
		} else if (i < n - tail && !keptBefore.has(i)) {
			// Only in the old order: gone, or it reappears elsewhere as `moved`.
			if (!kept.has(before[i].id)) out.push({ status: "removed", block: before[i] });
			i++;
		} else {
			out.push(
				prior.has(after[j].id) ? edited(after[j], "moved") : { status: "added", block: after[j] }
			);
			j++;
		}
	}
	for (let k = m - tail; k < m; k++) out.push(edited(after[k], "same"));
	return out;
}
