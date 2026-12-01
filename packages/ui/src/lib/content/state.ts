// Pure edits of a block list: each returns a new list and leaves its input alone.
import { type Block, newBlockId } from "./blocks.js";

/** Moves the block at `from` to `to` (clamped to the list). An index outside the list changes nothing. */
export function moveBlock<B extends Block>(blocks: readonly B[], from: number, to: number): B[] {
	const out = [...blocks];
	if (!Number.isInteger(from) || from < 0 || from >= out.length) return out;
	const [b] = out.splice(from, 1);
	out.splice(Math.max(0, Math.min(out.length, to)), 0, b);
	return out;
}

/** A deep copy with a new id, right after the original. Blocks are JSON, so the copy is a JSON round trip (it also copes with a reactive proxy, which `structuredClone` cannot). */
export function duplicateBlock<B extends Block>(
	blocks: readonly B[],
	id: string,
	newId = newBlockId()
): B[] {
	const at = blocks.findIndex((b) => b.id === id);
	if (at < 0) return [...blocks];
	return [
		...blocks.slice(0, at + 1),
		{ ...(JSON.parse(JSON.stringify(blocks[at])) as B), id: newId },
		...blocks.slice(at + 1),
	];
}

export const removeBlock = <B extends Block>(blocks: readonly B[], id: string): B[] =>
	blocks.filter((b) => b.id !== id);

/** Adds `block` at `at`, or at the end. */
export function insertBlock<B extends Block>(
	blocks: readonly B[],
	block: B,
	at = blocks.length
): B[] {
	const i = Math.max(0, Math.min(blocks.length, at));
	return [...blocks.slice(0, i), block, ...blocks.slice(i)];
}
