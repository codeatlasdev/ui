// ─── Density picked by the person (#2585): `--ca-density` on <html>, kept across visits ──
// The theme's `density` is the app's default; the init script puts a stored choice back before the first paint.
import { DENSITY_KEY, DENSITY_VALUES } from "./density-values.js";

export type DensityPreference = keyof typeof DENSITY_VALUES;

function stored(): DensityPreference | undefined {
	try {
		const value = localStorage.getItem(DENSITY_KEY);
		return (Object.keys(DENSITY_VALUES) as DensityPreference[]).find(
			(k) => DENSITY_VALUES[k] === value
		);
	} catch {
		return undefined; // no storage: the theme's own
	}
}

function createDensity() {
	let picked = $state(typeof document === "undefined" ? undefined : stored());
	return {
		/** `compact` or `comfortable`; `comfortable` until the person picks. */
		get preference(): DensityPreference {
			return picked ?? "comfortable";
		},
		setPreference(next: DensityPreference) {
			picked = next;
			document.documentElement.style.setProperty("--ca-density", DENSITY_VALUES[next]);
			try {
				localStorage.setItem(DENSITY_KEY, DENSITY_VALUES[next]);
			} catch {}
		},
	};
}

/** The spacing density the person chose; set it from your own settings screen too. */
export const density = createDensity();
