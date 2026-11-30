import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import Alert from "./Alert.svelte";

// #829 (WCAG 1.4.1, ADR 0003 "Meaning"): a status never rides on colour alone. In light, success and error
// tones cannot keep a lightness gap a red-green deficiency survives (AA caps both), so each severity of
// an Alert draws its own icon shape: the meaning survives any colour vision.
describe("status cue (#829)", () => {
	it("every Alert severity draws a different icon", async () => {
		const shapes = new Set<string>();
		for (const severity of ["success", "warning", "error", "info"] as const) {
			const screen = await render(Alert, { severity, title: "Saved" });
			const svg = screen.container.querySelector(".ca-alert__icon svg");
			expect(svg).not.toBeNull();
			shapes.add(
				[...(svg as SVGElement).querySelectorAll("path, circle, line, polyline").values()]
					.map((p) => p.outerHTML)
					.join("")
			);
			screen.unmount();
		}
		expect(shapes.size).toBe(4);
	});
});
