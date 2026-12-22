// ─── The cues of the caption file in use ──────────────────────────────────────────
import { devWarn } from "../utils/dev-warn.js";
import { type Cue, parseVtt } from "./vtt.js";

/** Fetches and parses the file `file()` names, once each; no file, no cues. Call during component setup. */
export function useCaptions(file: () => string | undefined) {
	let cues = $state.raw<Cue[]>([]);
	const cache = new Map<string, Cue[]>();
	$effect(() => {
		const src = file();
		if (!src) {
			cues = [];
			return;
		}
		const hit = cache.get(src);
		if (hit) {
			cues = hit;
			return;
		}
		const ctl = new AbortController();
		fetch(src, { signal: ctl.signal })
			.then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
			.then((text) => {
				const parsed = parseVtt(text);
				cache.set(src, parsed);
				cues = parsed;
			})
			.catch((err) => {
				if (err?.name !== "AbortError")
					devWarn(
						`video-vtt:${src}`,
						`<VideoPlayer> captions "${src}" did not load (${err?.message ?? err}). Serve them same-origin or with CORS.`
					);
			});
		return () => ctl.abort();
	});
	return {
		get cues() {
			return cues;
		},
	};
}
