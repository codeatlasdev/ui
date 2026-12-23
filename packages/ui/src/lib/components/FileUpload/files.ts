// ─── Which picked files FileUpload takes (#1159) ──────────────────────────────
// Pure rules, shared by the picker, the drop and the paste, and by `MessageComposer`'s attachments.

/** Limits on what can be attached. */
export interface FileLimits {
	/** The most files at once, counting those already attached and those still uploading. */
	count?: number;
	/** The largest size in bytes by type: an exact `image/png`, a family `image/*`, or `*` for the rest. A type with no entry has no size limit. */
	bytesByMime?: Record<string, number>;
}

export type RejectReason = "type" | "size" | "count" | "check";

/** How an uploaded result shows: its name, and a `url` to open it (and to preview an image). */
export interface UploadedItem {
	name: string;
	url?: string;
	type?: string;
}

/** `itemLabel` when the app gives none: a URL string, or an object with `name` / `url` / `type`. */
export function uploadedItem(result: unknown): UploadedItem {
	const from =
		typeof result === "string" ? { url: result } : ((result ?? {}) as Partial<UploadedItem>);
	const tail = from.url?.split(/[?#]/)[0]?.split("/").filter(Boolean).pop();
	return { name: from.name ?? tail ?? String(result), url: from.url, type: from.type };
}

export interface Rejected {
	file: File;
	reason: RejectReason;
	/** The limit that was passed: bytes for `size`, files for `count`. */
	limit?: number;
}

/** A file `FileUpload` refused, with the reason and a message in the active language. */
export interface FileRejection {
	file: File;
	reason: RejectReason;
	message: string;
}

/** How one attachment is doing: your app owns it (`status` prop), the tray only shows it. */
export interface FileStatus {
	/** `queued`, `uploading`, `done` or `error`. Default: none, the file is just attached. */
	state?: "queued" | "uploading" | "done" | "error";
	/** 0 to 1 while `uploading`: a progress bar. Without it the bar is indeterminate. */
	progress?: number;
	/** The message for `error`. */
	error?: string;
}

/** One row of the tray, as the `tray` snippet receives it. */
export interface TrayItem {
	key: string;
	file: File;
	/** An object URL for an image (revoked when it leaves the tray), else `null`. */
	preview: string | null;
	status: FileStatus;
	/** The description of an image (`altRequired`). */
	alt: string;
	/** An image still without the description `altRequired` asks for. */
	missingAlt: boolean;
	setAlt: (text: string) => void;
	remove: () => void;
}

/** Whether `file` matches an `accept` list (`.pdf`, `image/*`, `image/png`, comma separated). An empty list accepts all. */
export function matchesAccept(file: File, accept: string | undefined): boolean {
	const tokens = (accept ?? "")
		.split(",")
		.map((t) => t.trim().toLowerCase())
		.filter(Boolean);
	if (tokens.length === 0) return true;
	const type = file.type.toLowerCase();
	const name = file.name.toLowerCase();
	return tokens.some((t) =>
		t.startsWith(".")
			? name.endsWith(t)
			: t.endsWith("/*")
				? type.startsWith(t.slice(0, -1))
				: type === t
	);
}

/** The size limit for `file` from `bytesByMime` (the exact type, then its family, then `*`), or `undefined`. */
export function byteLimit(
	file: File,
	bytesByMime: Record<string, number> | undefined
): number | undefined {
	if (!bytesByMime) return undefined;
	const type = file.type.toLowerCase();
	return bytesByMime[type] ?? bytesByMime[`${type.split("/")[0]}/*`] ?? bytesByMime["*"];
}

export interface AdmitOptions {
	accept?: string;
	/** Largest size in bytes for any file. */
	maxSize?: number;
	limits?: FileLimits;
	/** How many files are already attached or uploading: they count toward `limits.count`. */
	taken?: number;
}

/**
 * Splits the picked files into those taken and those refused, in order: a file of a type that is not accepted
 * or that is too large is refused for that; of the rest, those past `limits.count` are refused for the count
 * (so a refused file never uses up a place).
 */
export function admitFiles(
	picked: readonly File[],
	options: AdmitOptions = {}
): { accepted: File[]; rejected: Rejected[] } {
	const { accept, maxSize, limits, taken = 0 } = options;
	const accepted: File[] = [];
	const rejected: Rejected[] = [];
	for (const file of picked) {
		if (!matchesAccept(file, accept)) {
			rejected.push({ file, reason: "type" });
			continue;
		}
		const sizeLimits = [maxSize, byteLimit(file, limits?.bytesByMime)].filter(
			(n): n is number => n !== undefined && n > 0
		);
		const limit = sizeLimits.length > 0 ? Math.min(...sizeLimits) : undefined;
		if (limit !== undefined && file.size > limit) {
			rejected.push({ file, reason: "size", limit });
			continue;
		}
		if (limits?.count !== undefined && taken + accepted.length >= limits.count) {
			rejected.push({ file, reason: "count", limit: limits.count });
			continue;
		}
		accepted.push(file);
	}
	return { accepted, rejected };
}
