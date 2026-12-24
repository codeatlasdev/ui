// Every direction, and the way back from a theme to the one it came from.
import type { StudioState } from "../studio-state";
import { type Direction, paperOf } from "./compose";
import { EDITORIAL } from "./editorial";
import { NIGHT } from "./night";
import { POSTER } from "./poster";
import { SOFT } from "./soft";

export { compose, type Direction, hex } from "./compose";

export const DIRECTIONS: Direction[] = [...EDITORIAL, ...POSTER, ...SOFT, ...NIGHT];

export const directionById = (id: string): Direction | undefined =>
	DIRECTIONS.find((d) => d.id === id);

/** The direction a theme was composed from, also after edits that keep its page colour. */
export function directionOf(state: Partial<StudioState>): Direction | undefined {
	const paper = state.colors?.light.background;
	return paper ? DIRECTIONS.find((d) => paperOf(d.palette) === paper) : undefined;
}
