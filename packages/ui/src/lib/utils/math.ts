/** `v` held inside `[min, max]`; `max` wins when the bounds cross. */
export const clamp = (v: number, min: number, max: number): number =>
	Math.min(max, Math.max(min, v));

/** `v` held inside `[0, 1]`. */
export const clamp01 = (v: number): number => clamp(v, 0, 1);
