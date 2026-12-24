import { afterNavigate, goto } from "$app/navigation";
import { page } from "$app/state";
import { localPath } from "../utils/local-path.js";
import { gotoOptions } from "./goto-options.js";

/**
 * A Drawer or Dialog whose open state is a URL param, so the record can be shared and reloaded. One history entry per
 * open: Back closes it, and closing never scrolls the page under it. Call it during component initialisation.
 *
 * ```svelte
 * <script>
 *   const order = useUrlPanel("order");
 * </script>
 * <a {...order.link("42")}>Order 42</a>
 * <Drawer {...order.props} title="Order">{#if order.value}<Order id={order.value} />{/if}</Drawer>
 * ```
 */
export function useUrlPanel(param: string) {
	// The entry under the current one is this page without the param: closing can step back to it.
	let pushed = false;
	afterNavigate((nav) => {
		const { from, to, type } = nav;
		if (!to?.url.searchParams.has(param)) pushed = false;
		else if (from?.url.pathname !== to.url.pathname) pushed = false;
		else if (!from.url.searchParams.has(param))
			pushed = type === "link" || type === "goto" || (type === "popstate" && nav.delta > 0);
	});

	const urlWith = (value: string | null) => {
		const url = new URL(page.url.href);
		if (value === null) url.searchParams.delete(param);
		else url.searchParams.set(param, value);
		return localPath(url);
	};
	/** Opens `value`; while the panel is open it swaps the record without another entry. */
	const show = (value: string) =>
		goto(urlWith(value), gotoOptions({ replace: page.url.searchParams.has(param), stay: true }));
	const close = () => {
		if (!page.url.searchParams.has(param)) return;
		// A link opened directly has no page of ours behind it: drop the param in place.
		if (pushed) history.back();
		else void goto(urlWith(null), gotoOptions({ replace: true, stay: true }));
	};

	return {
		get value() {
			return page.url.searchParams.get(param);
		},
		show,
		close,
		/** Spread on the row's `<a>`: a real link (new tab, copy) that opens without moving the list. */
		link(value: string) {
			return {
				href: urlWith(value),
				onclick: (e: MouseEvent) => {
					if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
					e.preventDefault();
					void show(value);
				},
			};
		},
		/** Spread on the `Drawer` or `Dialog`. */
		props: {
			get open() {
				return page.url.searchParams.has(param);
			},
			history: false,
			// Not `onclose`: on these it is the native event, which a dialog that opens again during its exit sends too.
			onOpenChange: (open: boolean) => {
				if (!open) close();
			},
		},
	};
}
