export type TargetStanding = "ahead" | "on-pace" | "behind";

/**
 * Where `value` stands against a goal (#2734): `ahead` once the target is reached, `behind` under
 * `expected * paceFloor` (what it should be by now), `on-pace` otherwise: also with no `expected`, or no target.
 */
export function targetStanding(
	value: number,
	target: number,
	expected?: number,
	paceFloor = 1
): TargetStanding {
	if (!(target > 0)) return "on-pace";
	if (value >= target) return "ahead";
	return expected !== undefined && value < expected * paceFloor ? "behind" : "on-pace";
}
