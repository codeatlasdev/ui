import { onTokensChange } from "../tokens/rgba.js";
import { type ExportTheme, pageTheme } from "./theme.js";

/**
 * The page theme as reactive state: re-read when the scheme, the preset or forced colors change. Call it while a
 * component initialises. The Canvas2D layer and the DOM card of a selected item read the same one, so an item
 * does not change color when it is selected.
 */
export function pageThemeState(): { readonly current: ExportTheme } {
	let theme = $state.raw<ExportTheme>(pageTheme());
	$effect(() => {
		const forced = window.matchMedia("(forced-colors: active)");
		const read = () => {
			theme = pageTheme({ forcedColors: forced.matches });
		};
		read();
		forced.addEventListener("change", read);
		const off = onTokensChange(read);
		return () => {
			forced.removeEventListener("change", read);
			off();
		};
	});
	return {
		get current() {
			return theme;
		},
	};
}
