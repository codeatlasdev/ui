// ─── The engine of the upload queue (#2494) ──────────────────────────────────
// Runs the app's `upload` for each file, a few at a time, with progress, retry and abort. Results are handed over
// in the order the files were picked, so parallel uploads never shuffle or lose them.

export interface UploadContext {
	/** 0 to 1. */
	onprogress: (ratio: number) => void;
	/** Aborted when the person removes the file or the component leaves. */
	signal: AbortSignal;
}

export type UploadFn<R> = (file: File, context: UploadContext) => Promise<R>;

export interface UploadItem {
	readonly id: number;
	readonly file: File;
	state: "queued" | "uploading" | "done" | "error";
	/** 0 to 1; `undefined` until the upload reports it. */
	progress: number | undefined;
	error: string;
}

export interface UploadQueueOptions<R> {
	upload: UploadFn<R>;
	/** A file finished: keep its result. */
	ondone: (result: R, file: File) => void;
	onerror?: (message: string, file: File) => void;
	/** Uploads at once. @default 3 */
	concurrency?: number;
}

/** The queue without its reactive state: `upload-queue.svelte.ts` supplies `items`. */
export abstract class UploadEngine<R> {
	/** Files not handed over yet: waiting, going up, or failed. */
	abstract items: UploadItem[];
	readonly #options: UploadQueueOptions<R>;
	readonly #aborts = new Map<number, AbortController>();
	readonly #results = new Map<number, R>();
	#nextId = 0;

	constructor(options: UploadQueueOptions<R>) {
		this.#options = options;
	}

	/** Something is still waiting or going up. */
	get busy(): boolean {
		return this.items.some((it) => it.state === "queued" || it.state === "uploading");
	}

	add(files: readonly File[]) {
		for (const file of files)
			this.items.push({
				id: ++this.#nextId,
				file,
				state: "queued",
				progress: undefined,
				error: "",
			});
		this.#pump();
	}

	retry(id: number) {
		const item = this.items.find((it) => it.id === id);
		if (item?.state !== "error") return;
		item.state = "queued";
		item.error = "";
		item.progress = undefined;
		this.#pump();
	}

	/** Drops a file, aborting its upload. */
	remove(id: number) {
		this.#aborts.get(id)?.abort();
		this.#aborts.delete(id);
		this.#results.delete(id);
		this.items = this.items.filter((it) => it.id !== id);
		this.#flush();
		this.#pump();
	}

	clear() {
		for (const abort of this.#aborts.values()) abort.abort();
		this.#aborts.clear();
		this.#results.clear();
		this.items = [];
	}

	#pump() {
		let room = (this.#options.concurrency ?? 3) - this.#aborts.size;
		for (const item of this.items) {
			if (room <= 0) return;
			if (item.state !== "queued") continue;
			room--;
			void this.#run(item);
		}
	}

	async #run(item: UploadItem) {
		const abort = new AbortController();
		this.#aborts.set(item.id, abort);
		item.state = "uploading";
		try {
			const result = await this.#options.upload(item.file, {
				signal: abort.signal,
				onprogress: (ratio) => (item.progress = Math.min(1, Math.max(0, ratio))),
			});
			if (abort.signal.aborted) return;
			this.#results.set(item.id, result);
			item.state = "done";
		} catch (e) {
			if (abort.signal.aborted) return;
			item.state = "error";
			item.error = e instanceof Error ? e.message : "";
			this.#options.onerror?.(item.error, item.file);
		}
		this.#aborts.delete(item.id);
		this.#flush();
		this.#pump();
	}

	/** Hands over the finished files, up to the first one still on its way. */
	#flush() {
		for (const item of [...this.items]) {
			if (item.state === "queued" || item.state === "uploading") return;
			if (item.state !== "done") continue;
			const result = this.#results.get(item.id) as R;
			this.#results.delete(item.id);
			this.items = this.items.filter((it) => it.id !== item.id);
			this.#options.ondone(result, item.file);
		}
	}
}
