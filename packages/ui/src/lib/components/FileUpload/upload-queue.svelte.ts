// ─── The upload queue of FileUpload (#2494), also for composers ───────────────

import { UploadEngine, type UploadItem, type UploadQueueOptions } from "./upload-engine.js";

export type { UploadContext, UploadFn, UploadItem, UploadQueueOptions } from "./upload-engine.js";

export class UploadQueue<R> extends UploadEngine<R> {
	items = $state<UploadItem[]>([]);
}

export const createUploadQueue = <R>(options: UploadQueueOptions<R>) => new UploadQueue<R>(options);
