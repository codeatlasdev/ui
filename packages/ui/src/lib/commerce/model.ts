// ─── @codeatlasdev/ui/commerce: the rules behind the blocks ──────────────────────────────────
//
// Nothing here prices anything. Amounts are integers in the currency's minor unit (`Cents`, as in
// `utils/money`), come from the server and pass through unchanged; the only arithmetic is the
// subtraction that shows "what is missing" and the limits of a quantity field.

import { clamp } from "../utils/math.js";
import type { Cents } from "../utils/money.js";

export interface QtyRules {
	/** Smallest quantity. Default 1. */
	min?: number;
	/** Largest quantity. Default none. */
	max?: number;
	/** Quantities are multiples of this (a box of 6). Default 1. */
	multiple?: number;
	/** Where the multiples are counted from: `80` with a `multiple` of 50 allows 80, 130, 180. Default 0. */
	stepFrom?: number;
}

/** A price step: from this quantity up, one unit costs `priceCents`. Sent by the server. */
export interface PriceTier {
	from: number;
	priceCents: Cents;
}

/** The smallest and largest allowed quantity on the grid of multiples; `hi < lo` when the grid has no point inside. */
function bounds({ min = 1, max, multiple = 1, stepFrom = 0 }: QtyRules) {
	const on = (round: (n: number) => number, n: number) =>
		stepFrom + round((n - stepFrom) / multiple) * multiple;
	return {
		lo: on(Math.ceil, min),
		hi: max === undefined ? Number.POSITIVE_INFINITY : on(Math.floor, max),
	};
}

function clampQty(n: number, rules: QtyRules): number {
	const { lo, hi } = bounds(rules);
	// No allowed quantity at all (a minimum of 7 with a maximum of 9 in boxes of 6): the minimum, never a loop.
	if (hi < lo) return rules.min ?? 1;
	return clamp(n, lo, hi);
}

/** The nearest allowed quantity: a whole number, on the grid of `multiple` from `stepFrom`, within `min` and `max`. */
export function snapQty(value: number, rules: QtyRules = {}): number {
	const { multiple = 1, stepFrom = 0 } = rules;
	if (!Number.isFinite(value))
		return clampQty(value > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY, rules);
	return clampQty(stepFrom + Math.round((value - stepFrom) / multiple) * multiple, rules);
}

/** One step up (`1`) or down (`-1`) to the next multiple, stopping at `min` and `max`. */
export function stepQty(value: number, direction: 1 | -1, rules: QtyRules = {}): number {
	const { multiple = 1, stepFrom = 0 } = rules;
	const at = (value - stepFrom) / multiple;
	const next = direction === 1 ? Math.floor(at) + 1 : Math.ceil(at) - 1;
	return clampQty(stepFrom + next * multiple, rules);
}

/** Index (in `tiers` as given) of the tier whose range holds `qty`, or -1 below the first. */
export function currentTier(tiers: PriceTier[], qty: number): number {
	let found = -1;
	tiers.forEach((tier, i) => {
		if (tier.from <= qty && (found < 0 || tier.from > tiers[found].from)) found = i;
	});
	return found;
}

/** The quantity range of each tier, sorted by `from`: it ends one before the next tier, the last is open. */
export function tierRanges(tiers: PriceTier[]): { from: number; to?: number }[] {
	const sorted = [...tiers].sort((a, b) => a.from - b.from);
	return sorted.map((t, i) =>
		i + 1 < sorted.length ? { from: t.from, to: sorted[i + 1].from - 1 } : { from: t.from }
	);
}

/**
 * What is missing for free shipping, and how full the bar is. `remaining` is the server's own figure when
 * it sends one; without it, it is `threshold - subtotal`, never below zero. Same type in and out.
 */
export function shippingProgress(subtotal: Cents, threshold: Cents, remaining?: Cents) {
	const big = typeof threshold === "bigint" || typeof subtotal === "bigint";
	const zero = (big ? 0n : 0) as Cents;
	const left =
		remaining ??
		(threshold > subtotal
			? ((big
					? BigInt(threshold) - BigInt(subtotal)
					: (threshold as number) - (subtotal as number)) as Cents)
			: zero);
	const reached = left <= 0 || Number(threshold) <= 0;
	const ratio = reached ? 1 : Math.min(1, Math.max(0, 1 - Number(left) / Number(threshold)));
	return { remaining: reached ? zero : left, ratio, reached };
}
