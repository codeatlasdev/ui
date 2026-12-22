import { tick } from "svelte";

/** Focus of a banner the app opens: into it, then back to the opener once it closes. */
export function consentFocus(banner: () => HTMLElement | undefined) {
	let opener: HTMLElement | null = null;
	return {
		enter() {
			const at = document.activeElement as HTMLElement | null;
			if (!banner()?.contains(at)) opener = at;
			void tick().then(() => banner()?.focus());
		},
		leave() {
			const to = opener;
			opener = null;
			if (!to) return;
			// Never steal focus from where the person already went.
			void tick().then(() => {
				const at = document.activeElement;
				if (!at || at === document.body) to.focus();
			});
		},
	};
}
