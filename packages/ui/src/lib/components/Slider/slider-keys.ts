/** The value a key moves a thumb to; `undefined` for a key the slider leaves alone. */
export function sliderKey(
	key: string,
	from: number,
	{ min, max, step, rtl }: { min: number; max: number; step: number; rtl: boolean }
): number | undefined {
	const s = step > 0 ? step : 1;
	const ahead = rtl ? -s : s;
	const to: Record<string, number> = {
		ArrowRight: from + ahead,
		ArrowUp: from + s,
		ArrowLeft: from - ahead,
		ArrowDown: from - s,
		PageUp: from + s * 10,
		PageDown: from - s * 10,
		Home: min,
		End: max,
	};
	return to[key];
}
