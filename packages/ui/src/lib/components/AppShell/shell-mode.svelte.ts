/**
 * `mobileBreakpoint` (#1172): a media query cannot read a prop, so the shell matches the width itself and the
 * CSS keys on `data-ca-shell`. Unset, or before the first measure (the server render), `current` is undefined:
 * there is no attribute and the static 900px query decides.
 */
export class ShellMode {
	current = $state<"mobile" | "desktop">();

	constructor(breakpoint: () => number | undefined) {
		$effect(() => {
			this.current = undefined;
			const px = breakpoint();
			if (px === undefined) return;
			// The same `- 0.02` as the 899.98px query: the breakpoint itself is desktop.
			const mq = matchMedia(`(max-width: ${px - 0.02}px)`);
			const sync = () => (this.current = mq.matches ? "mobile" : "desktop");
			sync();
			mq.onchange = sync;
			return () => (mq.onchange = null);
		});
	}
}
