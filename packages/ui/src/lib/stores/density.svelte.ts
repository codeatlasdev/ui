// ─── Density picked by the person (#2585): `--ca-density` on <html>, kept across visits ──
// The theme's `density` is the app's default; the init script puts a stored choice back before the first paint.
import { clientCommand } from "./command.js";
import { DENSITY_KEY, DENSITY_VALUES } from "./density-values.js";
import { writeStorage } from "./theme-storage.js";

export type DensityPreference = keyof typeof DENSITY_VALUES;

/** The choice kept from an earlier visit; a broken value is none. */
export function storedDensity(): DensityPreference | undefined {
	try {
		const value = JSON.parse(localStorage.getItem(DENSITY_KEY) ?? "{}")["--ca-density"];
		return (Object.keys(DENSITY_VALUES) as DensityPreference[]).find(
			(k) => DENSITY_VALUES[k] === value
		);
	} catch {
		return undefined; // no storage: the theme's own
	}
}

/** On the element itself: a later `colorScheme.setTokens` rewrites the sheet the init script made. */
const apply = (to: DensityPreference) =>
	document.documentElement.style.setProperty("--ca-density", DENSITY_VALUES[to]);

function createDensity() {
	let picked = $state(typeof document === "undefined" ? undefined : storedDensity());
	if (picked) apply(picked);
	return {
		/** `compact` or `comfortable`; `comfortable` until the person picks. */
		get preference(): DensityPreference {
			return picked ?? "comfortable";
		},
		setPreference: clientCommand((next: DensityPreference) => {
			picked = next;
			apply(next);
			writeStorage(DENSITY_KEY, { "--ca-density": DENSITY_VALUES[next] });
		}),
	};
}

/** The spacing density the person chose; set it from your own settings screen too. */
export const density = createDensity();
