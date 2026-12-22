import { getContext } from "svelte";
import { responsive } from "../../stores/responsive.svelte.js";

/** Whether the app is in its phone layout: what the shell measured (its `mobileBreakpoint`), else under 900px. Call it at component init. */
export function phoneLayout(): () => boolean {
	const shell = getContext<{ layout?: string } | undefined>("appshell");
	$effect(() => responsive.init());
	return () => (shell?.layout ? shell.layout === "mobile" : responsive.isMobile);
}

/**
 * The bar a phone shows over the page (`MobileHeader` in an `AppShellLayout`), for what the page puts beside its title
 * (#2419). `current` is undefined on a desktop layout, with no such bar (`mobileHeader={false}`, `fullscreen`, a header
 * of the app's own) and for a page inside a dialog, which covers it.
 */
export class ShellBar {
	current = $state.raw<HTMLElement>();
	/** False until the first look: the server and the first paint do not know yet. */
	settled = $state(false);

	constructor(page: () => HTMLElement | undefined) {
		const phone = phoneLayout();
		$effect(() => {
			const el = phone() ? page() : undefined;
			const main = el?.closest("dialog, [popover]") ? null : el?.closest(".ca-main");
			const find = () => {
				const header = main?.querySelector(":scope > .ca-shell__mobile-header");
				this.current = header?.querySelector<HTMLElement>(".ca-mobile-header__inner") ?? undefined;
				if (header) observer.observe(header, { childList: true });
			};
			const observer = new MutationObserver(find);
			if (main) observer.observe(main, { childList: true });
			find();
			this.settled = true;
			return () => observer.disconnect();
		});
	}
}

/** Moves the element into the bar, before the shell's own trailing actions; it leaves with the page. */
export const intoBar = (bar: HTMLElement) => (el: HTMLElement) => {
	bar.insertBefore(el, bar.querySelector(":scope > .ca-mobile-header__trailing"));
	return () => el.remove();
};
