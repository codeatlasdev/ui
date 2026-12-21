// Where a `ResizablePanels` layout starts and where it is kept: the app's `sizes`, a layout saved under `persist`, or
// the panels' `defaultSize`s.
import { storageGet, storageSet } from "../../utils/local-storage.js";
import { normalize, type PanelSpec } from "./splitter.js";

/** Sizes rounded the way they are reported and saved (two decimals). */
export const rounded = (sizes: readonly number[]) => sizes.map((n) => Math.round(n * 100) / 100);

/** The layout saved under `key`, as sizes in `specs` order, when it names exactly these panels. */
export function stored(key: string | undefined, specs: readonly PanelSpec[]): number[] | null {
	if (!key) return null;
	const v = storageGet<unknown>(key, null);
	if (!v || typeof v !== "object") return null;
	const saved = v as Record<string, number>;
	const ok =
		specs.length === Object.keys(saved).length && specs.every((s) => Number.isFinite(saved[s.id]));
	return ok ? normalize(specs.map((s) => saved[s.id])) : null;
}

export function save(key: string, specs: readonly PanelSpec[], sizes: readonly number[]): void {
	storageSet(key, Object.fromEntries(specs.map((s, i) => [s.id, sizes[i]])));
}

/** `given` (the app's sizes, one per panel) when it fits these panels, else `null`. */
export function controlled(
	given: readonly number[] | undefined,
	specs: readonly PanelSpec[]
): number[] | null {
	if (!given || given.length !== specs.length || !given.every(Number.isFinite)) return null;
	return normalize([...given]);
}

/** Panels with a `defaultSize` keep it; the others share what is left. `starts` holds each panel's default (`NaN` = none). */
export function fromDefaults(starts: readonly number[]): number[] {
	const open = starts.filter(Number.isNaN).length;
	const taken = starts.reduce((sum, n) => sum + (Number.isNaN(n) ? 0 : n), 0);
	const share = open ? Math.max(0, 100 - taken) / open : 0;
	return normalize(starts.map((n) => (Number.isNaN(n) ? share : n)));
}
