import type { goto } from "$app/navigation";
import { VERSION } from "@sveltejs/kit";

interface GotoIntent {
	/** Replace the history entry instead of adding one. */
	replace?: boolean;
	/** Leave focus and scroll where they are. */
	stay?: boolean;
}

/**
 * The options of `goto` for the SvelteKit that runs. Never both spellings: Kit 3 renamed `replaceState`, `keepFocus`
 * and `noScroll`, and its dev server throws on the old names (#2188).
 */
export function gotoOptions(
	{ replace = false, stay = false }: GotoIntent,
	version: string = VERSION
): Parameters<typeof goto>[1] {
	const options = version.startsWith("2.")
		? { replaceState: replace, keepFocus: stay, noScroll: stay }
		: { replace, reset: !stay };
	return options as Parameters<typeof goto>[1];
}
