import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import Alert from "./Alert.svelte";

const body = (text: string) => createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

describe("Alert variant=banner (#769)", () => {
	const body = createRawSnippet(() => ({
		render: () => "<span>Scheduled maintenance tonight</span>",
	}));

	it("spans its container edge to edge, square, with no side bar", async () => {
		const screen = await render(Alert, { severity: "warning", variant: "banner", children: body });
		const el = screen.container.querySelector(".ca-alert") as HTMLElement;
		const cs = getComputedStyle(el);
		expect(el.classList).toContain("ca-alert--banner");
		expect(cs.borderTopLeftRadius).toBe("0px");
		expect(cs.borderLeftWidth).toBe("0px");
		expect(el.getBoundingClientRect().width).toBe(screen.container.getBoundingClientRect().width);
		expect(getComputedStyle(el.querySelector(".ca-alert__bar") as HTMLElement).display).toBe(
			"none"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("stays a rounded inline alert by default", async () => {
		const screen = await render(Alert, { severity: "warning", children: body });
		expect(
			getComputedStyle(screen.container.querySelector(".ca-alert") as HTMLElement)
				.borderTopLeftRadius
		).not.toBe("0px");
	});
});

describe("Alert close button on a touch screen (#1336)", () => {
	// A tap lands where the finger is, not on the 28px glyph: every point of a touchTarget()-sized square centred on
	// the button must hit it. `elementFromPoint` is what the browser routes the tap to, overlay and clipping included.
	it("taps up to half the touch target away from the centre hit the button", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		try {
			const screen = await render(Alert, {
				severity: "info",
				title: "Session expires soon",
				closable: true,
				onclose: () => {},
				children: body("Save your work."),
			});
			expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			const close = screen.container.querySelector(".ca-alert__close") as HTMLElement;
			const r = close.getBoundingClientRect();
			const cx = r.left + r.width / 2;
			const cy = r.top + r.height / 2;
			const reach = touchTarget() / 2 - 1;
			const misses = [
				[cx - reach, cy],
				[cx + reach, cy],
				[cx, cy - reach],
				[cx, cy + reach],
				[cx - reach, cy - reach],
				[cx + reach, cy - reach],
				[cx - reach, cy + reach],
				[cx + reach, cy + reach],
			].filter(([x, y]) => !close.contains(document.elementFromPoint(x, y)));
			expect(misses, `button ${r.width}x${r.height} at ${r.left},${r.top}`).toEqual([]);
		} finally {
			await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
		}
	});
});

// Contrast of every severity, with and without a title and dismiss button (the DOM layer checks the roles without it).
describe("Alert contrast", () => {
	it.each(["success", "warning", "error", "info"] as const)(
		"severity %s is visible and passes axe with contrast",
		async (severity) => {
			const screen = await render(Alert, {
				severity,
				title: "Heads up",
				closable: true,
				onclose: () => {},
				children: body("Details here"),
			});
			await expect.element(screen.getByRole("alert")).toBeVisible();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);
});
