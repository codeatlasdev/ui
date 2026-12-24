// The person's transparency choice (#2588). `system` leaves the decision to the stylesheet's media queries;
// `reduced` and `full` go on `<html data-ca-transparency>`, which the init script writes before first paint.
import { devWarn } from "../utils/dev-warn.js";
import { command } from "./command.js";
import { createMediaStore } from "./reduced-motion.svelte.js";
import { readStorage, writeStorage } from "./theme-storage.js";

export type TransparencyPreference = "system" | "reduced" | "full";

const KEY = "ca-transparency";
const PREFERENCES: readonly TransparencyPreference[] = ["system", "reduced", "full"];

function createTransparency() {
	const os = createMediaStore(
		"(prefers-reduced-transparency: reduce), (prefers-contrast: more)",
		false
	);
	let preference = $state<TransparencyPreference>(readStorage(KEY, PREFERENCES, "system"));

	function apply() {
		if (typeof document === "undefined") return;
		const html = document.documentElement;
		if (preference === "system") html.removeAttribute("data-ca-transparency");
		else html.setAttribute("data-ca-transparency", preference);
	}

	return {
		/** The choice: `system` (the OS decides), `reduced` or `full`. */
		get preference(): TransparencyPreference {
			return preference;
		},
		/** Whether surfaces are opaque now. `false` on the server. */
		get reduced(): boolean {
			return preference === "system" ? os.value : preference === "reduced";
		},
		/** Saves the choice on this device and applies it at once. A boolean is what a `Switch` gives. */
		set: command((choice: boolean | TransparencyPreference) => {
			preference = typeof choice === "boolean" ? (choice ? "reduced" : "full") : choice;
			writeStorage(KEY, preference);
			apply();
			if (
				typeof document !== "undefined" &&
				!getComputedStyle(document.documentElement).getPropertyValue("--ca-x-transparency-sheet")
			)
				devWarn(
					"transparency-sheet",
					'transparency.set() changes nothing without import "@codeatlasdev/ui/styles/transparency.css"'
				);
		}),
		/** Follows the OS in `reduced`; call once in the root layout. Returns cleanup. */
		init: command(() => {
			apply();
			return os.init();
		}),
	};
}

/**
 * Reduced transparency as a setting of the app (#2588): `transparency.set(true)` turns blur off and fills
 * opaque, saved per device and applied before first paint. `system` (the default) follows
 * `prefers-reduced-transparency` and `prefers-contrast: more`.
 */
export const transparency = createTransparency();
