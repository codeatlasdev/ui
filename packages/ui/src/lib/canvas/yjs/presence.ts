import type { Point } from "../core/types.js";

/** What `Awareness` of `y-protocols` offers, as far as the board uses it: the app owns the real one. */
export interface AwarenessLike {
	clientID: number;
	setLocalStateField(field: string, value: unknown): void;
	getStates(): Map<number, Record<string, unknown>>;
	on(event: "change", fn: () => void): void;
	off(event: "change", fn: () => void): void;
}

/** Another person's pointer on the board, in world units. */
export interface RemoteCursor {
	id: number;
	name: string;
	color: string;
	x: number;
	y: number;
}

const FIELD = "ca-cursor";

/** Plain `#rrggbb` or a CSS custom property name: what a remote client may send is never put in a style as is. */
const safeColor = (c: unknown) =>
	typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c) ? c : "var(--ca-brand-main)";

/**
 * Shares this person's pointer and reads everyone else's. `publish(point)` at pointer-move rate (it is
 * throttled to one per `interval` ms), `publish(undefined)` when the pointer leaves.
 */
export function presence(
	awareness: AwarenessLike,
	self: { name: string; color: string },
	options: { interval?: number; now?: () => number } = {}
) {
	const { interval = 33, now = () => performance.now() } = options;
	let sent = Number.NEGATIVE_INFINITY;
	return {
		publish(point: Point | undefined) {
			if (point) {
				const t = now();
				if (t - sent < interval) return;
				sent = t;
			}
			awareness.setLocalStateField(
				FIELD,
				point ? { name: self.name, color: self.color, x: point.x, y: point.y } : null
			);
		},
		/** Calls `fn` with the other people's cursors whenever they change. Returns the stop function. */
		observe(fn: (cursors: RemoteCursor[]) => void): () => void {
			const read = () => {
				const out: RemoteCursor[] = [];
				for (const [id, state] of awareness.getStates()) {
					const c = state[FIELD] as
						| { name?: unknown; color?: unknown; x?: unknown; y?: unknown }
						| null
						| undefined;
					if (id === awareness.clientID || !c) continue;
					if (typeof c.x !== "number" || typeof c.y !== "number") continue;
					if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
					out.push({
						id,
						name: typeof c.name === "string" ? c.name.slice(0, 40) : "",
						color: safeColor(c.color),
						x: c.x,
						y: c.y,
					});
				}
				fn(out);
			};
			awareness.on("change", read);
			read();
			return () => awareness.off("change", read);
		},
	};
}
