export interface TableWindowInput {
	/** `scrollTop` of the scroll region. */
	scrollTop: number;
	/** Height of the scroll region; 0 before it is measured. */
	viewport: number;
	/** Height of one body row. */
	rowHeight: number;
	/** Rows in the body. */
	count: number;
	/** Rows kept beyond the viewport on each side. */
	overscan: number;
}

/** Viewport assumed before the region is measured (and on the server): enough rows to fill a tall screen. */
export const FALLBACK_VIEWPORT = 800;

/** The rows `[start, end)` of a fixed-height body to render. */
export function windowRange({
	scrollTop,
	viewport,
	rowHeight,
	count,
	overscan,
}: TableWindowInput): { start: number; end: number } {
	const height = viewport || FALLBACK_VIEWPORT;
	const start = Math.min(count, Math.max(0, Math.floor(scrollTop / rowHeight) - overscan));
	const end = Math.min(count, Math.ceil((scrollTop + height) / rowHeight) + overscan);
	return { start, end };
}
