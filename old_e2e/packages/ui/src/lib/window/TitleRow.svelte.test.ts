import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import type { WindowProbe } from "./plan.js";
import Harness from "./TitleRowHarness.test.svelte";

// #1315: the one title row, per OS.
const row = (c: HTMLElement) => q<HTMLElement>(c, ".ca-title-row");
const buttons = (c: HTMLElement) =>
	Array.from(c.querySelectorAll<HTMLButtonElement>(".ca-caption"));
const rect = (el: Element) => el.getBoundingClientRect();
const OSES: [string, WindowProbe][] = [
	["macOS", { os: "macos" }],
	["Windows", { os: "windows" }],
	["Linux", { os: "linux", buttonLayout: "close:minimize,maximize" }],
	["tiling", { os: "linux", tiling: true }],
];

describe("TitleRow (#1315)", () => {
	for (const [name, probe] of OSES) {
		it(`${name}: one row, title and axe`, async () => {
			const screen = await render(Harness, { probe });
			const r = row(screen.container);
			await expect.element(screen.getByText("Atlas")).toBeVisible();
			expect(r.tagName).toBe("HEADER");
			// One row: the page starts right under it, and it never exceeds the row token.
			const token = parseFloat(getComputedStyle(r).getPropertyValue("--ca-title-row"));
			expect(rect(r).height).toBeLessThanOrEqual(token + 0.5);
			expect(
				Math.round(
					q<HTMLElement>(screen.container, '[data-testid="below"]').getBoundingClientRect().top
				)
			).toBe(Math.round(rect(r).bottom));
			expect(r.getAttribute("data-os")).toBe(probe.os);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("macOS: leaves room for the traffic lights and draws no caption buttons", async () => {
		const screen = await render(Harness, { probe: { os: "macos" } });
		expect(buttons(screen.container)).toHaveLength(0);
		const lead = q<HTMLElement>(screen.container, '[data-testid="lead"]');
		expect(rect(lead).left - rect(row(screen.container)).left).toBeGreaterThanOrEqual(70);
	});

	it("Windows: three named buttons at the right edge, in order", async () => {
		const screen = await render(Harness, { probe: { os: "windows" } });
		const names = buttons(screen.container).map((b) => b.getAttribute("aria-label"));
		expect(names).toEqual(["Minimize", "Maximize", "Close"]);
		const last = buttons(screen.container)[2];
		expect(Math.round(rect(row(screen.container)).right - rect(last).right)).toBe(0);
		expect(Math.round(rect(last).height)).toBe(Math.round(rect(row(screen.container)).height));
		expect(Math.round(rect(last).top)).toBe(Math.round(rect(row(screen.container)).top));
	});

	it("Linux: follows the layout, close on the left", async () => {
		const screen = await render(Harness, {
			probe: { os: "linux", buttonLayout: "close:minimize,maximize" },
		});
		const all = buttons(screen.container);
		expect(all.map((b) => b.getAttribute("aria-label"))).toEqual(["Close", "Minimize", "Maximize"]);
		expect(Math.round(rect(all[0]).left - rect(row(screen.container)).left)).toBe(0);
		expect(rect(all[1]).left).toBeGreaterThan(rect(screen.getByText("Atlas").element()).right);
	});

	it("tiling: no caption buttons, the app menu stays", async () => {
		const screen = await render(Harness, { probe: { os: "linux", tiling: true } });
		expect(buttons(screen.container)).toHaveLength(0);
		await expect.element(screen.getByRole("button", { name: "App menu" })).toBeVisible();
	});

	it("is a drag region, and the interactive parts are not", async () => {
		const screen = await render(Harness, { probe: { os: "windows" } });
		const r = row(screen.container);
		expect(r.hasAttribute("data-tauri-drag-region")).toBe(true);
		expect(q<HTMLElement>(r, ".ca-title-row__title").hasAttribute("data-tauri-drag-region")).toBe(
			true
		);
		const lead = q<HTMLElement>(screen.container, '[data-testid="lead"]');
		expect(lead.hasAttribute("data-tauri-drag-region")).toBe(false);
		const region = (el: Element) => getComputedStyle(el).getPropertyValue("-webkit-app-region");
		expect(region(r)).toBe("drag");
		expect(region(lead)).toBe("no-drag");
		expect(region(buttons(screen.container)[0])).toBe("no-drag");
	});

	it("double click on the title maximizes, on a button or a tiling row it does not", async () => {
		const onmaximize = vi.fn();
		const screen = await render(Harness, { probe: { os: "windows" }, onmaximize });
		await userEvent.dblClick(screen.getByText("Atlas"));
		expect(onmaximize).toHaveBeenCalledTimes(1);
		await userEvent.dblClick(screen.getByRole("button", { name: "Sidebar" }));
		expect(onmaximize).toHaveBeenCalledTimes(1);
		screen.unmount();
		const tiled = vi.fn();
		const t = await render(Harness, { probe: { os: "linux", tiling: true }, onmaximize: tiled });
		await userEvent.dblClick(t.getByText("Atlas"));
		expect(tiled).not.toHaveBeenCalled();
	});

	it("caption buttons call their handlers; maximize reads Restore when maximized", async () => {
		const onminimize = vi.fn();
		const onmaximize = vi.fn();
		const onclose = vi.fn();
		const screen = await render(Harness, {
			probe: { os: "windows" },
			maximized: true,
			onminimize,
			onmaximize,
			onclose,
		});
		await screen.getByRole("button", { name: "Minimize" }).click();
		await screen.getByRole("button", { name: "Restore" }).click();
		await screen.getByRole("button", { name: "Close" }).click();
		expect([
			onminimize.mock.calls.length,
			onmaximize.mock.calls.length,
			onclose.mock.calls.length,
		]).toEqual([1, 1, 1]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Windows close turns the error colour on hover, the others do not", async () => {
		const screen = await render(Harness, { probe: { os: "windows" } });
		const probe = document.createElement("span");
		probe.style.background = "var(--ca-semantic-error)";
		document.body.append(probe);
		const error = getComputedStyle(probe).backgroundColor;
		probe.remove();
		const close = screen.getByRole("button", { name: "Close" });
		await userEvent.hover(close);
		await expect.poll(() => getComputedStyle(close.element()).backgroundColor).toBe(error);
		const min = screen.getByRole("button", { name: "Minimize" });
		await userEvent.hover(min);
		await expect.poll(() => getComputedStyle(min.element()).backgroundColor).not.toBe(error);
	});

	it("tab order follows the row: leading, app menu, then the caption buttons", async () => {
		const screen = await render(Harness, { probe: { os: "windows" } });
		await userEvent.tab();
		expect((document.activeElement as HTMLElement).getAttribute("aria-label")).toBe("Sidebar");
		await userEvent.tab();
		expect((document.activeElement as HTMLElement).getAttribute("aria-label")).toBe("App menu");
		await userEvent.tab();
		expect((document.activeElement as HTMLElement).getAttribute("aria-label")).toBe("Minimize");
		expect(screen.container.contains(document.activeElement)).toBe(true);
	});

	it("mirrors in right-to-left: Windows buttons move to the left edge", async () => {
		document.documentElement.dir = "rtl";
		try {
			const screen = await render(Harness, { probe: { os: "windows" } });
			const all = buttons(screen.container);
			expect(Math.round(rect(all[2]).left - rect(row(screen.container)).left)).toBe(0);
		} finally {
			document.documentElement.dir = "";
		}
	});

	it("is opaque when the probe asks for reduced transparency", async () => {
		const screen = await render(Harness, {
			probe: { os: "windows", prefersReducedTransparency: true },
		});
		expect(row(screen.container).hasAttribute("data-opaque")).toBe(true);
		expect(getComputedStyle(row(screen.container)).backdropFilter).toBe("none");
	});

	it("keeps a visible focus ring on a caption button", async () => {
		const screen = await render(Harness, { probe: { os: "windows" } });
		buttons(screen.container)[0].focus();
		await userEvent.keyboard("{Shift>}{Shift/}");
		await userEvent.tab({ shift: true });
		await userEvent.tab();
		expect(getComputedStyle(document.activeElement as HTMLElement).outlineStyle).toBe("solid");
	});
});
