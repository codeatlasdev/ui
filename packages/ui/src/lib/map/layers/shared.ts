// What every layer of `./layers` shares.
import { deckColor, type Rgba } from "../color.js";
import { useMapTheme } from "../theme.svelte.js";

const theme = useMapTheme();

/** `token` at `alpha`, read through the theme so a `$derived` that calls a layer follows scheme and preset. */
export const tone = (token: string, alpha: number): Rgba => deckColor(theme.color(token, alpha));

/** Loads optional peers; a missing one is reported once per call and yields `null`. */
export async function peers<T extends unknown[]>(
	layer: string,
	loads: { [K in keyof T]: [name: string, load: () => Promise<T[K]>] }
): Promise<T | null> {
	try {
		return (await Promise.all(loads.map(([, load]) => load()))) as T;
	} catch (cause) {
		const names = loads.map(([name]) => `"${name}"`).join(", ");
		console.error(
			`[ca-ui] ${layer} needs the optional peers ${names}: install them. The map is drawn without this layer.`,
			cause
		);
		return null;
	}
}

export interface Base<T> {
	data: readonly T[];
	/** Layer id. Keep it stable: deck.gl updates the layer in place instead of recreating it. */
	id?: string;
	/** A design token (`--ca-brand-main`) or any CSS color. */
	token?: string;
	/** Lets `onlayerhover`/`onlayerclick` and `tooltip` of MapStage see the layer. */
	pickable?: boolean;
}
