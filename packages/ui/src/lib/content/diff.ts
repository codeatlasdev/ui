// What changed between two versions of a document: block by block, by id.
import type { Block } from "./blocks.js";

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
	// Longest common subsequence of ids.
	const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
	for (let i = n - 1; i >= 0; i--)
		for (let j = m - 1; j >= 0; j--)
			lcs[i][j] =
				before[i].id === after[j].id
					? lcs[i + 1][j + 1] + 1
					: Math.max(lcs[i + 1][j], lcs[i][j + 1]);

	const prior = new Map(before.map((b) => [b.id, b]));
	const kept = new Set(after.map((b) => b.id));
	const out: BlockDiffEntry[] = [];
	const edited = (b: Block, status: BlockChange): BlockDiffEntry => {
		const was = prior.get(b.id) as Block;
		return same(was, b) ? { status, block: b } : { status: "changed", block: b, before: was };
	};
	let i = 0;
	let j = 0;
	while (i < n || j < m) {
		if (i < n && j < m && before[i].id === after[j].id) {
			out.push(edited(after[j], "same"));
			i++;
			j++;
		} else if (i < n && (j >= m || lcs[i + 1][j] >= lcs[i][j + 1])) {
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
	return out;
}
