// ─── Fullscreen and picture-in-picture (#668) ─────────────────────────────────────────────────────
// Feature detected, promise based, never throws: a browser without the API, or one that refuses the
// request (no user gesture, a policy), answers `false`. Pass a document in tests.

/** What this browser can do for a tile. */
export interface StageCapabilities {
	fullscreen: boolean;
	pictureInPicture: boolean;
}

/** The parts of `Document` the helpers read; every member may be missing. */
type Doc = Record<string, unknown>;
type El = Record<string, unknown>;

const realDocument = (): Doc =>
	typeof document === "undefined" ? {} : (document as unknown as Doc);

/** `fullscreen` and `pictureInPicture`: `false` when the document does not enable them (WebKit's prefix counts). */
export function stageCapabilities(doc: Doc = realDocument()): StageCapabilities {
	return {
		fullscreen: Boolean(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled),
		pictureInPicture: Boolean(doc.pictureInPictureEnabled),
	};
}

/**
 * Enters fullscreen on `el`, or leaves it when `el` is the fullscreen element. Resolves `true` when `el`
 * is fullscreen afterwards, `false` otherwise (left, unsupported or refused). Call it from a click or key handler.
 */
export async function toggleFullscreen(el: object, doc: Doc = realDocument()): Promise<boolean> {
	if (!stageCapabilities(doc).fullscreen) return false;
	try {
		const current = doc.fullscreenElement ?? doc.webkitFullscreenElement;
		if (current === el) {
			await ((doc.exitFullscreen ?? doc.webkitExitFullscreen) as (() => unknown) | undefined)?.call(
				doc
			);
			return false;
		}
		const request = ((el as El).requestFullscreen ?? (el as El).webkitRequestFullscreen) as
			| (() => unknown)
			| undefined;
		if (!request) return false;
		await request.call(el);
		return true;
	} catch {
		return false;
	}
}

/**
 * Enters picture-in-picture for `video`, or leaves it when `video` is already the floating one. Resolves
 * `true` when `video` floats afterwards. `false` for a browser without it, a video with
 * `disablePictureInPicture`, or a refusal (no metadata yet, no gesture).
 */
export async function togglePictureInPicture(
	video: object,
	doc: Doc = realDocument()
): Promise<boolean> {
	if (!stageCapabilities(doc).pictureInPicture || (video as El).disablePictureInPicture)
		return false;
	try {
		if (doc.pictureInPictureElement === video) {
			await (doc.exitPictureInPicture as (() => unknown) | undefined)?.call(doc);
			return false;
		}
		const request = (video as El).requestPictureInPicture as (() => unknown) | undefined;
		if (!request) return false;
		await request.call(video);
		return true;
	} catch {
		return false;
	}
}
