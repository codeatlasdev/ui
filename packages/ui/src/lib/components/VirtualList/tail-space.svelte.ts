// ─── The room under an anchored row (`anchorKey`, #2350) ───────────────────────────────────────────
import { untrack } from "svelte";
import { observedBlockSize } from "../../utils/observed-size.js";

interface Anchored {
	key(): string | number | undefined;
	keys(): (string | number)[];
	offsets(): number[];
	viewport(): number;
	scroller(): HTMLElement | null;
	jump(key: string | number): void;
	/** The anchor was removed: the tail may be followed again. */
	release(): void;
}

/**
 * `space`: what must be added under the content so the anchored row can sit at the top of the viewport.
 * It shrinks as rows below it fill the view. Each new key is scrolled to once. Call at component init.
 */
export function useTailSpace(list: Anchored) {
	let footer = $state(0);
	const at = $derived.by(() => {
		const key = list.key();
		return key === undefined ? -1 : list.keys().indexOf(key);
	});
	const space = $derived.by(() => {
		if (at < 0) return 0;
		const offsets = list.offsets();
		const below = offsets[offsets.length - 1] - offsets[at] + footer;
		return Math.max(0, Math.round((list.viewport() - below) * 100) / 100);
	});

	let done: string | number | undefined;
	$effect(() => {
		const key = list.key();
		if (!list.scroller()) return;
		if (key === undefined) {
			if (done !== undefined) untrack(list.release);
			done = undefined;
		} else if (at >= 0 && key !== done) {
			done = key;
			untrack(() => list.jump(key));
		}
	});

	return {
		get space() {
			return space;
		},
		measureFooter(el: HTMLElement) {
			const ro = new ResizeObserver(([e]) => (footer = observedBlockSize(e)));
			ro.observe(el);
			return () => {
				ro.disconnect();
				footer = 0;
			};
		},
	};
}
