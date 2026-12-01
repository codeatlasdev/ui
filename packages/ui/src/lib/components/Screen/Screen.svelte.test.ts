import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { detect } from "../../testing/detectors";
import type { ScreenDecision } from "./Screen.svelte";
import Harness from "./Screen.test.svelte";

const decisionOf = (seen: ScreenDecision[][], action: string) =>
	seen.at(-1)?.find((d) => d.action === action);
const action = (c: HTMLElement, id: string) => c.querySelector(`[data-ca-action="${id}"]`);
const shown = (el: Element | null) => !!el && el.checkVisibility();

afterEach(async () => {
	document.documentElement.classList.remove("dark");
	await page.viewport(1280, 720);
});

// devWarn prints once per key; every case below has its own title or labels, so each one warns on its own.
describe("Screen dev warnings (#1588)", () => {
	it("two primaries: the screen's own and a filled button in the body", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Harness, { bodyPrimary: true });
		await vi.waitFor(() =>
			expect(warn.mock.calls.map((c) => String(c[0])).join("\n")).toMatch(
				/2 primary actions \("Save", "Send proposal"\)/
			)
		);
		warn.mockRestore();
	});

	it("a title that looks like an id or a slug", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Harness, { title: "d1f21275" });
		await vi.waitFor(() =>
			expect(warn.mock.calls.map((c) => String(c[0])).join("\n")).toMatch(
				/title "d1f21275" looks like an id or a slug/
			)
		);
		await render(Harness, { title: "acme-corp-renewal" });
		await vi.waitFor(() =>
			expect(warn.mock.calls.map((c) => String(c[0])).join("\n")).toMatch(
				/title "acme-corp-renewal" looks like an id/
			)
		);
		warn.mockRestore();
	});

	it("kind custom without a reason", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Harness, { kind: "custom" });
		await vi.waitFor(() =>
			expect(warn.mock.calls.map((c) => String(c[0])).join("\n")).toMatch(
				/kind="custom"> has no reason/
			)
		);
		warn.mockRestore();
	});

	it("says nothing about a screen that follows the rules", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Harness, { title: "Renewal of Acme Corp" });
		await render(Harness, {
			kind: "custom",
			reason: "A kiosk home: no recipe has a full-bleed canvas",
			title: "Kiosk",
		});
		await settled();
		expect(warn.mock.calls.filter((c) => String(c[0]).includes("<Screen"))).toEqual([]);
		warn.mockRestore();
	});
});

describe("Screen actions (#1588)", () => {
	it("shows one primary, once, and runs it", async () => {
		const log: string[] = [];
		const screen = await render(Harness, { log, title: "Renewal of Acme Corp 1" });
		const primaries = screen.container.querySelectorAll("[data-ca-primary]");
		expect(primaries).toHaveLength(1);
		expect(screen.container.querySelectorAll(".ca-btn--filled")).toHaveLength(1);
		await screen.getByRole("button", { name: "Save" }).click();
		expect(log).toEqual(["Save"]);
	});

	it("1280px: every secondary is in the header, the reason is 'fits'", async () => {
		const seen: ScreenDecision[][] = [];
		const screen = await render(Harness, { seen, title: "Renewal of Acme Corp 2" });
		for (const id of ["export", "duplicate", "archive", "share"]) {
			await expect
				.element(screen.getByRole("button", { name: id[0].toUpperCase() + id.slice(1) }))
				.toBeVisible();
		}
		await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0));
		expect(seen.at(-1)).toEqual([
			{ action: "save", placement: "header", reason: "primary" },
			{ action: "export", placement: "header", reason: "fits" },
			{ action: "duplicate", placement: "header", reason: "fits" },
			{ action: "archive", placement: "header", reason: "fits" },
			{ action: "share", placement: "header", reason: "fits" },
			{ action: "delete-deal", placement: "overflow", reason: "destructive" },
		]);
		const root = screen.container.querySelector("[data-ca-kind]") as HTMLElement;
		expect(JSON.parse(root.dataset.caDecisions as string)).toEqual(seen.at(-1));
		expect(root.dataset.caKind).toBe("record");
	});

	it("390px demotes a secondary to the menu with the reason, 1280px brings it back", async () => {
		await page.viewport(390, 844);
		const seen: ScreenDecision[][] = [];
		const screen = await render(Harness, { seen, title: "Renewal of Acme Corp 3" });
		await vi.waitFor(() => expect(decisionOf(seen, "share")?.placement).toBe("overflow"));
		expect(decisionOf(seen, "share")?.reason).toBe("container-width");
		expect(decisionOf(seen, "export")).toEqual({
			action: "export",
			placement: "header",
			reason: "fits",
		});
		expect(shown(action(screen.container, "share"))).toBe(false);
		// The row never scrolls sideways and the page does not either.
		const rowEl = screen.container.querySelector(".ca-screen__actions") as HTMLElement;
		expect(rowEl.scrollWidth).toBeLessThanOrEqual(rowEl.clientWidth + 1);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
		// It is in the menu, in the row's order, before the destructive one.
		await screen.getByRole("button", { name: "More actions" }).click();
		const items = [...document.querySelectorAll('[role="menuitem"]')].map((e) =>
			e.textContent?.trim()
		);
		expect(items.indexOf("Share")).toBeGreaterThan(-1);
		expect(items.indexOf("Share")).toBeLessThan(items.indexOf("Delete deal"));
		await page.viewport(1280, 720);
		await vi.waitFor(() => expect(decisionOf(seen, "share")?.placement).toBe("header"));
		expect(decisionOf(seen, "share")?.reason).toBe("fits");
		expect(shown(action(screen.container, "share"))).toBe(true);
	});

	it("a secondary in the menu runs the action", async () => {
		await page.viewport(390, 844);
		const log: string[] = [];
		const seen: ScreenDecision[][] = [];
		const screen = await render(Harness, { log, seen, title: "Renewal of Acme Corp 4" });
		await vi.waitFor(() => expect(decisionOf(seen, "share")?.placement).toBe("overflow"));
		await screen.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: "Share" }).click();
		expect(log).toEqual(["Share"]);
	});

	it("390px: the primary leaves the header for the bar at the bottom", async () => {
		await page.viewport(390, 844);
		const seen: ScreenDecision[][] = [];
		const screen = await render(Harness, { seen, title: "Renewal of Acme Corp 5" });
		const primary = screen.container.querySelector("[data-ca-primary]") as HTMLElement;
		await vi.waitFor(() => expect(primary.closest(".ca-sticky-actions")).not.toBeNull());
		expect(screen.container.querySelectorAll("[data-ca-primary]")).toHaveLength(1);
		expect(primary.closest(".ca-page-shell__header")).toBeNull();
		expect(decisionOf(seen, "save")).toEqual({
			action: "save",
			placement: "bottom",
			reason: "narrow-viewport",
		});
		await page.viewport(1280, 720);
		await vi.waitFor(() =>
			expect(
				screen.container.querySelector("[data-ca-primary]")?.closest(".ca-page-shell__header")
			).not.toBeNull()
		);
		expect(screen.container.querySelector(".ca-sticky-actions")).toBeNull();
	});

	it("a destructive action is never in the header and asks before it runs", async () => {
		const log: string[] = [];
		const seen: ScreenDecision[][] = [];
		const screen = await render(Harness, { log, seen, title: "Renewal of Acme Corp 6" });
		expect(screen.getByRole("button", { name: "Delete deal" }).elements()).toHaveLength(0);
		await screen.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: "Delete deal" }).click();
		const dialog = page.getByRole("alertdialog", { name: "Delete deal?" });
		await expect.element(dialog).toBeVisible();
		expect(log).toEqual([]);
		await page.getByRole("button", { name: "Cancel" }).click();
		await expect.element(dialog).not.toBeInTheDocument();
		expect(log).toEqual([]);
		await screen.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: "Delete deal" }).click();
		await page.getByRole("alertdialog").getByRole("button", { name: "Delete deal" }).click();
		await vi.waitFor(() => expect(log).toEqual(["Delete deal"]));
		expect(decisionOf(seen, "delete-deal")).toEqual({
			action: "delete-deal",
			placement: "overflow",
			reason: "destructive",
		});
	});

	it("with no destructive action there is no menu until something moves", async () => {
		const screen = await render(Harness, { destructive: [], title: "Renewal of Acme Corp 7" });
		await settled();
		expect(screen.getByRole("button", { name: "More actions" }).elements()).toHaveLength(0);
	});

	it("an entity id is metadata beside the title, never the title", async () => {
		const screen = await render(Harness, { title: "Renewal of Acme Corp 8" });
		const h1 = screen.container.querySelector("h1") as HTMLElement;
		expect(h1.textContent).toBe("Renewal of Acme Corp 8");
		expect(screen.container.querySelector(".ca-screen__id")?.textContent).toBe("d1f21275");
		expect(h1.contains(screen.container.querySelector(".ca-screen__id"))).toBe(false);
		expect(screen.container.querySelector(".ca-page-shell__description")?.textContent).toBe("Deal");
	});

	it("status is drawn as chips, never as buttons", async () => {
		const screen = await render(Harness, { title: "Renewal of Acme Corp 9" });
		await expect.element(screen.getByText("Overdue invoice")).toBeVisible();
		const chips = [...screen.container.querySelectorAll(".ca-status-chip")];
		expect(chips.map((c) => c.textContent?.trim())).toEqual([
			"Overdue invoice",
			"Renewal in 30 days",
		]);
		for (const chip of chips) {
			expect(chip.closest("button, a, [role=button]")).toBeNull();
			expect(chip.querySelector("button, a, [tabindex]")).toBeNull();
		}
		expect(screen.getByRole("button", { name: /Overdue|Renewal in/ }).elements()).toHaveLength(0);
	});

	it("each kind sets the page width; custom keeps the default", async () => {
		const layouts: Record<string, string | null> = {};
		for (const kind of ["list", "form", "settings", "record", "dashboard", "custom"] as const) {
			const screen = await render(Harness, {
				kind,
				reason: "Needs a full-bleed canvas",
				title: `Kind ${kind}`,
			});
			layouts[kind] = (
				screen.container.querySelector(".ca-page-shell") as HTMLElement
			).getAttribute("data-layout");
			screen.unmount();
		}
		expect(layouts).toEqual({
			list: "table",
			form: "form",
			settings: "settings",
			record: "record",
			dashboard: "dashboard",
			custom: null,
		});
	});
});

describe("Screen accessibility (#1588)", () => {
	for (const scheme of ["light", "dark"] as const)
		describe(scheme, () => {
			it("rest, menu open and confirmation open have no violations", async () => {
				document.documentElement.classList.toggle("dark", scheme === "dark");
				const screen = await render(Harness, { title: `Renewal of Acme Corp ${scheme}` });
				expect(await checkA11y(screen.container)).toHaveNoViolations();
				await screen.getByRole("button", { name: "More actions" }).click();
				await expect.element(page.getByRole("menuitem", { name: "Delete deal" })).toBeVisible();
				expect(await checkA11y(document.body)).toHaveNoViolations();
				await page.getByRole("menuitem", { name: "Delete deal" }).click();
				await expect.element(page.getByRole("alertdialog")).toBeVisible();
				expect(await checkA11y(document.body)).toHaveNoViolations();
			});

			it("390px, with a secondary in the menu and the bar at the bottom", async () => {
				document.documentElement.classList.toggle("dark", scheme === "dark");
				await page.viewport(390, 844);
				const seen: ScreenDecision[][] = [];
				const screen = await render(Harness, { seen, title: `Renewal of Acme Corp m${scheme}` });
				await vi.waitFor(() => expect(decisionOf(seen, "share")?.placement).toBe("overflow"));
				expect(await checkA11y(screen.container)).toHaveNoViolations();
			});
		});
});

describe("Screen against the detectors (#1588)", () => {
	for (const [w, h] of [
		[360, 780],
		[390, 844],
		[768, 1024],
		[1280, 720],
	] as const)
		it(`${w}px: no error finding`, async () => {
			await page.viewport(w, h);
			const seen: ScreenDecision[][] = [];
			await render(Harness, { seen, title: `Renewal of Acme Corp d${w}` });
			await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0));
			await settled();
			// The shared live region (`announce()`) is 1px at -1px and the `gutter` detector reads it as text on the edge: it is
			// the page's, not the screen's, and earlier tests of this file leave it behind. Judge the screen alone.
			document.querySelector("[data-ca-announcer]")?.remove();
			const found = await detect(window);
			expect(found.filter((f) => f.severity === "error")).toEqual([]);
		});
});
