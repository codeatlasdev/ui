import { describe, expect, it, mock } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, click, render } from "../../../../tests/dom-layer/render.svelte.ts";
import Alert from "./Alert.svelte";

// The DOM-layer half of Alert.svelte.test.ts and status-cue.svelte.test.ts (unrun in old_e2e/ since #1769) (#1354 pilot). Banner geometry and the
// touch target of the close button (layout, pointer emulation) stay in the browser file.
const body = (text: string) => createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

describe("Alert", () => {
	it("renders an alert region with title and content", async () => {
		const screen = render(Alert, {
			severity: "info",
			title: "Heads up",
			children: body("Details here"),
		});
		expect(screen.getByRole("alert").getAttribute("aria-live")).toBe("polite");
		expect(screen.getByText("Heads up")).toBeTruthy();
		expect(screen.getByText("Details here")).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it.each(["success", "warning", "error", "info"] as const)(
		"severity %s keeps role=alert, hides the decorative icon and passes axe",
		async (severity) => {
			const screen = render(Alert, { severity, title: "T", children: body("Body") });
			const alert = screen.getByRole("alert");
			expect(alert.classList.contains(`ca-alert--${severity}`)).toBe(true);
			expect(alert.querySelector(".ca-alert__icon")?.getAttribute("aria-hidden")).toBe("true");
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);

	it("omits the title when not provided", () => {
		const screen = render(Alert, { severity: "info", children: body("Only body") });
		expect(screen.container.querySelector(".ca-alert__title")).toBeNull();
		expect(screen.getByText("Only body")).toBeTruthy();
	});

	it("does not render a dismiss button unless closable", () => {
		const screen = render(Alert, { severity: "info", children: body("x") });
		expect(screen.queryByRole("button", { name: "Dismiss alert" })).toBeNull();
	});

	it("closable renders a dismiss button that calls onclose", async () => {
		const onclose = mock();
		const screen = render(Alert, {
			severity: "error",
			title: "Falha",
			closable: true,
			onclose,
			children: body("x"),
		});
		const btn = screen.getByRole("button", { name: "Dismiss alert" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await click(btn);
		expect(onclose).toHaveBeenCalledTimes(1);
	});
});

describe("Alert variant=banner (#769)", () => {
	it("is a banner alert and passes axe", async () => {
		const screen = render(Alert, {
			severity: "warning",
			variant: "banner",
			children: body("Scheduled maintenance tonight"),
		});
		expect(screen.getByRole("alert").classList.contains("ca-alert--banner")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("stays an inline alert by default", () => {
		const screen = render(Alert, { severity: "warning", children: body("x") });
		expect(screen.getByRole("alert").classList.contains("ca-alert--banner")).toBe(false);
	});
});

// #829 (WCAG 1.4.1, ADR 0003 "Meaning"): a status never rides on colour alone; each severity draws its own icon shape.
describe("status cue (#829)", () => {
	it("every Alert severity draws a different icon", () => {
		const shapes = new Set<string>();
		for (const severity of ["success", "warning", "error", "info"] as const) {
			const screen = render(Alert, { severity, title: "Saved" });
			const svg = screen.container.querySelector(".ca-alert__icon svg");
			expect(svg).not.toBeNull();
			shapes.add(
				[...(svg as SVGElement).querySelectorAll("path, circle, line, polyline")]
					.map((p) => p.outerHTML)
					.join("")
			);
			screen.unmount();
		}
		expect(shapes.size).toBe(4);
	});
});
