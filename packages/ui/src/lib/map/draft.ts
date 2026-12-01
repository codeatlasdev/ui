// ─── The geometry of a polygon being drawn (`MapStage drawMode`) ─────────────
// Pure: no deck.gl, no DOM. `draft-layers.ts` turns the result into layers.

/** `[lng, lat]`. */
export type DraftPoint = [number, number];

export interface DraftShape {
	/** The open line to draw while there are fewer than three points. */
	line: DraftPoint[] | null;
	/** The polygon to draw from three points. */
	polygon: DraftPoint[] | null;
	/** One handle per committed vertex (never the pointer). */
	handles: DraftPoint[];
}

/** A polygon needs three vertices, whatever `minVertices` says. */
const MIN_POLYGON = 3;

/**
 * What to draw for `draft`. `cursor` is the pointer position: the outline follows it as a preview,
 * but it is not a vertex yet, so it gets no handle and only shows with a vertex to start from.
 */
export function draftShape(draft: readonly DraftPoint[], cursor?: DraftPoint | null): DraftShape {
	const handles = [...draft];
	const points = cursor && draft.length > 0 ? [...draft, cursor] : handles;
	return {
		line: points.length === 2 ? points : null,
		polygon: points.length >= MIN_POLYGON ? points : null,
		handles,
	};
}

/** Whether `draft` has enough vertices to close into a polygon. */
export function canFinish(draft: readonly DraftPoint[], minVertices = MIN_POLYGON): boolean {
	return draft.length >= Math.max(MIN_POLYGON, minVertices);
}
