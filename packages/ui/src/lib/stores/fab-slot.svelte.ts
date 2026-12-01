import { untrack } from "svelte";

// ─── FAB slots: which bottom corner a floating action button holds ───────────
// A floating action button, a "new items" pill or a help character each sit in a bottom corner. The one
// that arrives first calls `useFabSlot("right")`; whatever can sit on either side (`CornerAssistant`
// `side="auto"`) reads `fabSlots.taken` and goes to the other one.

export type FabSide = "left" | "right";

const claims = $state<Record<FabSide, number>>({ left: 0, right: 0 });

/**
 * Holds the bottom `side` corner for as long as the calling component lives. Call it while the component
 * initialises (it is an effect: nothing is claimed on the server). Two claims on one side count twice, so
 * the corner frees up when the last holder unmounts.
 */
export function useFabSlot(side: FabSide): void {
	$effect(() => {
		untrack(() => {
			claims[side]++;
		});
		return () => {
			untrack(() => {
				claims[side]--;
			});
		};
	});
}

/** Reactive view of the claims. `fabSlots.taken("right")` is true while a `useFabSlot("right")` holder is mounted. */
export const fabSlots = {
	taken(side: FabSide): boolean {
		return claims[side] > 0;
	},
};
