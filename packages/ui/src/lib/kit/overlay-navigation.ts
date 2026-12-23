import { goto } from "$app/navigation";

let unwind: (() => Promise<void>) | undefined;

/** `<OverlayHistory />` registers how to give its history entries back. Returns the cleanup. */
export function onOverlayUnwind(run: () => Promise<void>): () => void {
	unwind = run;
	return () => {
		if (unwind === run) unwind = undefined;
	};
}

/**
 * `goto` for a URL change made while a Dialog, Sheet or Drawer is open: the overlay's history entry is given back
 * first, so `replace`, scroll, focus and `state` are honoured. Same arguments as `goto` from `$app/navigation`.
 */
export async function closeThenGoto(...args: Parameters<typeof goto>): Promise<void> {
	await unwind?.();
	await goto(...args);
}
