import type { Celebration } from "./confetti.js";

export interface CelebrateOptions {
	/** Particles in the burst. Default 120. */
	particles?: number;
	/** Fan width in degrees. Default 80. */
	spread?: number;
	/** Where it starts, as a share of the viewport. Default the bottom center. */
	origin?: { x: number; y: number };
	/** Fill colors. Default the brand and the four semantic tones. */
	colors?: string[];
	/**
	 * Name of the milestone. A key celebrates once: a second call (an effect that ran twice, a remount)
	 * does nothing, also after the first one ended.
	 */
	key?: string;
	/**
	 * Where the seen keys live, to carry "already celebrated" across reloads: any `Set`, or a persisted
	 * store with `has` and `add`. Without it the keys last until the page does.
	 */
	once?: { has(key: string): boolean; add(key: string): unknown };
}

const session = new Set<string>();

/**
 * Confetti on demand, on a canvas of its own that is removed when it ends. The engine is imported the
 * first time it runs, so it is not in your initial bundle. Under `prefers-reduced-motion` it draws
 * nothing. Resolves with the running burst, or `undefined` when nothing ran (reduced motion, or the
 * `key` was already celebrated).
 * @example `await celebrate({ key: "first-goal" })`
 */
export async function celebrate(options: CelebrateOptions = {}): Promise<Celebration | undefined> {
	const seen = options.once ?? session;
	if (options.key !== undefined) {
		// Reserved before the import resolves, so two calls in the same tick cannot both run.
		if (seen.has(options.key)) return;
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		seen.add(options.key);
	} else if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	const { burst } = await import("./confetti.js");
	return burst({
		particles: options.particles ?? 120,
		spread: options.spread ?? 80,
		origin: options.origin ?? { x: 0.5, y: 1 },
		colors: options.colors,
	});
}
