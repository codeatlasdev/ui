// The page at rest after `detectPage` changed a style, size or media feature: both run in the page.

/**
 * Frame by frame until nothing has moved for three frames, at most 30: what a style, size or media change set
 * off is done. A virtual list gives its rows their new height a few frames after the text grows, from a
 * ResizeObserver and then a frame of its own, so one still frame is not yet rest (#1870). Runs in the page.
 */
export const settle = async () => {
	let last = "";
	for (let i = 0, still = 0; i < 30 && still < 3; i++) {
		await new Promise(requestAnimationFrame);
		const now = [...document.querySelectorAll("body *")]
			.map((e) => e.getBoundingClientRect().top)
			.join();
		still = now === last ? still + 1 : 0;
		last = now;
	}
};

/**
 * Every finite animation running is finished: the page at rest. Restoring a media feature gives the entrance
 * animations their `animation` back and they play from the start (#1871); loops never end and are left alone.
 * Runs in the page, after `settle`.
 */
export const rest = () => {
	for (const a of document.getAnimations())
		if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
};

/** After a viewport or media change is put back: the page as a visitor who changed nothing sees it. */
export const atRest = async (run: (fn: () => unknown) => Promise<unknown>) => {
	await run(settle);
	await run(rest);
};
