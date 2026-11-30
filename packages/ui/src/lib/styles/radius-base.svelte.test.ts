import { afterEach, describe, expect, it } from "vitest";

/**
 * #677: one `--ca-radius-base` (the `md` step, 10px) from which xs..xl derive, times `--ca-radius-scale`.
 * The defaults must compute to the pixels the stylesheet had before the knob existed.
 */
const ROLES = { xs: 4, sm: 6, md: 10, lg: 14, xl: 20 } as const;
const root = document.documentElement;

afterEach(() => {
	root.style.removeProperty("--ca-radius-base");
	root.style.removeProperty("--ca-radius-scale");
});

/** Computed `border-radius` of a probe that reads `value`. */
function radius(value: string): string {
	const probe = document.createElement("div");
	probe.style.borderRadius = value;
	document.body.append(probe);
	const out = getComputedStyle(probe).borderTopLeftRadius;
	probe.remove();
	return out;
}

describe("--ca-radius-base (#677)", () => {
	it.each([0.8, 0, 1, 1.25, 2])(
		"default roles compute to calc(Npx * scale) at scale %s",
		(scale) => {
			root.style.setProperty("--ca-radius-scale", String(scale));
			for (const [role, px] of Object.entries(ROLES))
				expect(radius(`var(--ca-radius-${role})`), `${role} @ ${scale}`).toBe(
					radius(`calc(${px}px * ${scale})`)
				);
		}
	);

	it("derives every role from the base: 20px doubles the scale", () => {
		root.style.setProperty("--ca-radius-scale", "1");
		root.style.setProperty("--ca-radius-base", "20px");
		for (const [role, px] of Object.entries(ROLES))
			expect(radius(`var(--ca-radius-${role})`), role).toBe(radius(`${px * 2}px`));
	});

	it("takes rem, and the control role follows md", () => {
		root.style.setProperty("--ca-radius-scale", "1");
		root.style.setProperty("--ca-radius-base", "0.5rem");
		expect(radius("var(--ca-radius-control)")).toBe(radius("0.5rem"));
	});
});
