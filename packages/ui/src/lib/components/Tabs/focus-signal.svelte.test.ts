import { afterEach, describe, expect, it } from "vitest";
import { cdp, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Host from "./TabsSignal.test.svelte";

// #1229 AC9: one signal per state. The active tab with keyboard focus shows at most two layers: its own
// state mark (the pill fill, or the line underline) and the ring, never a third (an extra fill, a shadow).
// AC5: under prefers-contrast: more the ring is 3px wide.
const opaque = (c: string) => c !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(c);
function layers(el: HTMLElement) {
	const s = getComputedStyle(el);
	const after = getComputedStyle(el, "::after");
	const out: string[] = [];
	if (opaque(s.backgroundColor)) out.push("fill");
	if (s.outlineStyle !== "none" && Number.parseFloat(s.outlineWidth) > 0) out.push("ring");
	if (s.boxShadow !== "none") out.push("shadow");
	if (
		after.content !== "none" &&
		opaque(after.backgroundColor) &&
		Number.parseFloat(after.height) > 0
	)
		out.push("underline");
	return out;
}

describe("focus signal (#1229)", () => {
	afterEach(async () => {
		await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	});

	for (const variant of ["pill", "line"] as const) {
		it(`${variant}: the focused active tab shows its mark and the ring, nothing more`, async () => {
			const screen = await render(Host, { variant });
			screen.getByRole("button", { name: "Before" }).element().focus();
			await userEvent.keyboard("{Tab}");
			const tab = screen.getByRole("tab", { name: "Account" }).element() as HTMLElement;
			expect(document.activeElement).toBe(tab);
			const l = layers(tab);
			expect(l).toContain("ring");
			expect(l.length, l.join(" + ")).toBeLessThanOrEqual(2);
		});
	}

	it("prefers-contrast: more draws a 3px ring", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-contrast", value: "more" }],
		});
		const screen = await render(Host, {});
		screen.getByRole("button", { name: "Before" }).element().focus();
		await userEvent.keyboard("{Tab}");
		const tab = screen.getByRole("tab", { name: "Account" }).element() as HTMLElement;
		expect(getComputedStyle(tab).outlineWidth).toBe("3px");
	});
});
