// The smallest type of an app someone reads all day: 13px beside a mouse, 14px on a phone. The root size is 15px,
// so those are 0.875rem and 0.9375rem. The middle term is below the floor from 900px up and far above the ceiling
// under it, so one token value serves both.
const SMALLEST = "clamp(0.875rem, calc((900px - 100vw) * 1000), 0.9375rem)";

/** Theme overrides that lift every small type step to that floor. */
export const readable: Record<string, string> = Object.fromEntries(
	[
		"--ca-font-size-nano",
		"--ca-font-size-micro",
		"--ca-font-size-caption",
		"--ca-font-size-label",
		"--ca-font-size-body2",
		"--ca-font-size-button",
	].map((token) => [token, SMALLEST])
);
