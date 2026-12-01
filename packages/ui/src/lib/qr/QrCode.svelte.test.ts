import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { setLocale } from "../i18n/index.js";
import QrCode from "./QrCode.svelte";

afterEach(() => setLocale("en"));

describe("QrCode (#1136)", () => {
	it("draws a named image: dark modules on a light tile with the quiet zone", async () => {
		const screen = await render(QrCode, {
			props: { value: "https://example.com/pair/abc", label: "Scan to pair" },
		});
		const svg = screen.getByRole("img", { name: "Scan to pair" });
		await expect.element(svg).toBeVisible();
		const el = q<SVGSVGElement>(screen.container, "svg");
		const [, , w] = el.getAttribute("viewBox")?.split(" ").map(Number) ?? [];
		// version 3 (29 modules) + 2 x 4 of quiet zone.
		expect(w).toBe(37);
		expect(q(screen.container, "rect").getAttribute("fill")).toBe("#fff");
		expect(q(screen.container, "path").getAttribute("fill")).toBe("#000");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("stays dark on light in a dark theme", async () => {
		document.documentElement.classList.add("dark");
		try {
			const screen = await render(QrCode, { props: { value: "x" } });
			expect(q(screen.container, "rect").getAttribute("fill")).toBe("#fff");
			expect(q(screen.container, "path").getAttribute("fill")).toBe("#000");
		} finally {
			document.documentElement.classList.remove("dark");
		}
	});

	it("is the requested size in CSS pixels and square", async () => {
		const screen = await render(QrCode, { props: { value: "x", size: 120 } });
		const r = q(screen.container, ".ca-qr").getBoundingClientRect();
		expect([Math.round(r.width), Math.round(r.height)]).toEqual([120, 120]);
	});

	it("without a value it is a busy placeholder, not an empty image", async () => {
		const screen = await render(QrCode, { props: {} });
		await expect
			.element(screen.getByRole("img", { name: "Generating the code" }))
			.toHaveAttribute("aria-busy", "true");
		expect(screen.container.querySelector("svg")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("expired dims the code, says so and offers a new one", async () => {
		const onrefresh = vi.fn();
		const screen = await render(QrCode, { props: { value: "x", expired: true, onrefresh } });
		expect(screen.getByRole("status").element().textContent).toBe("This code expired");
		await screen.getByRole("button", { name: "Generate a new code" }).click();
		expect(onrefresh).toHaveBeenCalledOnce();
		expect(Number(getComputedStyle(q(screen.container, "svg")).opacity)).toBeLessThan(0.5);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a text too long for a code is an alert, never a broken drawing", async () => {
		const screen = await render(QrCode, { props: { value: "x".repeat(3000), ecc: "L" } });
		expect(screen.getByRole("alert").element().textContent).toBe(
			"The text is too long for a QR code"
		);
		expect(screen.container.querySelector("svg")).toBeNull();
	});

	it("is translated", async () => {
		setLocale("pt-BR");
		const screen = await render(QrCode, {
			props: { value: "x", expired: true, onrefresh: () => {} },
		});
		await expect.element(screen.getByRole("img", { name: "Código QR" })).toBeVisible();
		await expect.element(screen.getByText("Este código expirou")).toBeVisible();
	});
});
