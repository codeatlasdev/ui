/** How a counted number is written, in the app's locale: grouping, currency or percent points. */
export type CountFormat = "number" | "currency" | "percent";

/**
 * Writes `n` for the screen. With no `format` a settled number is written as is (`exact`) and a number
 * in flight keeps the decimals of its target, so the width does not jump while it counts.
 */
export function formatCount(
	n: number,
	locale: string,
	format: CountFormat | undefined,
	currency: string | undefined,
	decimals: number,
	exact: boolean
): string {
	if (format === "currency")
		return new Intl.NumberFormat(locale, { style: "currency", currency: currency ?? "BRL" }).format(
			n
		);
	if (!format) return exact ? String(n) : n.toFixed(decimals);
	const digits = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
	return new Intl.NumberFormat(
		locale,
		format === "percent" ? { ...digits, style: "unit", unit: "percent" } : digits
	).format(n);
}

/** A change in percent points, signed and in the app's locale: "+12.4%", "+12,4%" in pt-BR. */
export const formatTrend = (n: number, locale: string): string =>
	new Intl.NumberFormat(locale, {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
		signDisplay: "exceptZero",
	}).format(n) + "%";

/** Decimals a number is written with: those of its shortest form, at most 4. */
export const decimalsOf = (n: number) => Math.min(4, (String(n).split(".")[1] ?? "").length);

/**
 * Counts from `from` to `to` on requestAnimationFrame with an ease-out cubic: `onFrame` gets each step
 * and `onDone` runs once at the end, which is exactly `to` (no frame ever writes it). Returns the cancel.
 */
export function countTo(
	from: number,
	to: number,
	duration: number,
	onFrame: (n: number) => void,
	onDone: () => void
): () => void {
	let raf = 0;
	let t0: number | undefined;
	const tick = (now: number) => {
		t0 ??= now;
		const p = Math.min(1, (now - t0) / duration);
		if (p >= 1) return onDone();
		onFrame(from + (to - from) * (1 - (1 - p) ** 3));
		raf = requestAnimationFrame(tick);
	};
	onFrame(from);
	raf = requestAnimationFrame(tick);
	return () => cancelAnimationFrame(raf);
}
