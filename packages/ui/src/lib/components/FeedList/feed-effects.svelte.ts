// The effects of FeedList that follow its scroll box. Call during init.
import { untrack } from "svelte";
import { away, keepInPlace, watchEnd } from "./feed-scroll.js";

/** What lands above the reader must not move what they read, where the browser does not anchor by itself. */
export function feedAnchor(opts: {
	rows: () => unknown;
	list: () => HTMLElement | null;
	page: () => boolean;
}) {
	let restore: (() => void) | undefined;
	$effect.pre(() => {
		void opts.rows();
		untrack(() => {
			const list = opts.list();
			restore = list && away(list, opts.page()) ? keepInPlace(list, opts.page()) : undefined;
		});
	});
	$effect(() => {
		void opts.rows();
		untrack(() => restore?.());
	});
}

/** The end in view asks for the next page (`pageGate`); watched again whenever the answer could change. */
export function feedEnd(opts: {
	changed: () => unknown;
	box: () => { list: HTMLElement | null; sentinel: HTMLElement | null };
	page: () => boolean;
	rootMargin: () => string;
	hasMore: () => boolean;
	auto: () => void;
	rearm: () => void;
}) {
	$effect(() => {
		void opts.changed();
		const more = opts.hasMore();
		const { list, sentinel } = opts.box();
		if (!more) opts.auto();
		if (!list || !sentinel || !more) return;
		return watchEnd(list, sentinel, opts.page(), opts.rootMargin(), opts.auto, opts.rearm);
	});
}
