// A draft kept on this device, per user and per document, and the error a publish raises on a version conflict.
import type { Block } from "./blocks.js";

/** Throw it from `onpublish` when the server holds a newer version: the editor keeps the local blocks. */
export class BlockConflictError extends Error {
	constructor(
		message = "version conflict",
		readonly serverVersion?: string | number
	) {
		super(message);
		this.name = "BlockConflictError";
	}
}

export interface Draft {
	blocks: Block[];
	/** The version the draft was started from. */
	base?: string | number;
	savedAt: number;
}

export interface BlockDraft {
	/** The storage key: it holds the whole scope. */
	readonly key: string;
	load(): Draft | undefined;
	/** `false` when the storage refused it (full, private mode, or none on the server). */
	save(blocks: readonly Block[], base?: string | number): boolean;
	clear(): void;
}

export interface BlockDraftOptions {
	/** Who and what: `[userId, documentId]`. Every part is required, so a draft is never shared by two users. */
	scope: readonly string[];
	storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
	now?: () => number;
}

const isBlock = (b: unknown): b is Block =>
	!!b &&
	typeof b === "object" &&
	typeof (b as Block).id === "string" &&
	typeof (b as Block).type === "string";

export function createBlockDraft({
	scope,
	storage,
	now = Date.now,
}: BlockDraftOptions): BlockDraft {
	if (scope.length === 0 || scope.some((s) => !s))
		throw new Error("[ca-ui] createBlockDraft: scope needs a non-empty user id and document id");
	// Looked up at use, so a draft made while rendering on the server works once it runs in the browser.
	const store = () => storage ?? globalThis.localStorage;
	const key = `ca-draft:${scope.map(encodeURIComponent).join(":")}`;
	return {
		key,
		load() {
			try {
				const raw = store().getItem(key);
				if (!raw) return undefined;
				const d = JSON.parse(raw) as Draft;
				return Array.isArray(d.blocks) && d.blocks.every(isBlock) && typeof d.savedAt === "number"
					? d
					: undefined;
			} catch {
				return undefined;
			}
		},
		save(blocks, base) {
			try {
				store().setItem(key, JSON.stringify({ blocks, base, savedAt: now() }));
				return true;
			} catch {
				return false;
			}
		},
		clear() {
			try {
				store().removeItem(key);
			} catch {
				// nothing to clear
			}
		},
	};
}
