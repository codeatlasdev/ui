/** Resolves with the element once `find` returns one, or `null` after `timeout` ms or an abort. */
export function waitForTarget(
	find: () => HTMLElement | null,
	timeout: number,
	signal: AbortSignal
): Promise<HTMLElement | null> {
	return new Promise((resolve) => {
		const done = (el: HTMLElement | null) => {
			observer.disconnect();
			clearTimeout(timer);
			signal.removeEventListener("abort", stop);
			resolve(el);
		};
		const stop = () => done(null);
		const observer = new MutationObserver(() => {
			const el = find();
			if (el) done(el);
		});
		const timer = setTimeout(stop, timeout);
		signal.addEventListener("abort", stop);
		observer.observe(document.body, { childList: true, subtree: true, attributes: true });
		const now = find();
		if (now || signal.aborted) done(now);
	});
}
