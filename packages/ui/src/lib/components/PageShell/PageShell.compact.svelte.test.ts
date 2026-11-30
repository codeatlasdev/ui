import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { auditLayout } from "../../testing/layout-audit.js";
import Host from "./PageShellCompact.test.svelte";

// #1044: a one-line header. 82-105px of title block (tile, 22px title, badge, description) and a filter row
// that is always there pushed the first row of a list down 10-27% of the screen on a desktop, 24-60% on a phone.
const rect = (el: Element) => el.getBoundingClientRect();
async function mount(props: Parameters<typeof render<typeof Host>>[1], vw = 1440, vh = 900) {
	await page.viewport(vw, vh);
	const screen = await render(Host, props);
	await settled();
	const q = (s: string) => screen.container.querySelector(s) as HTMLElement;
	return { screen, header: q(".ca-page-shell__header"), q };
}

describe("PageShell density=compact (#1044)", () => {
	afterEach(async () => {
		vi.restoreAllMocks();
		await page.viewport(1280, 720);
	});

	for (const [vw, vh] of [
		[1440, 900],
		[390, 844],
	] as const) {
		it(`one header line of at most 48px at ${vw}px, no tile, no visible description`, async () => {
			const { screen, header, q } = await mount({ density: "compact" }, vw, vh);
			expect(rect(header).height).toBeLessThanOrEqual(48);
			expect(rect(q(".ca-page-shell__icon")).width).toBeLessThanOrEqual(16.5);
			const h1 = screen.getByRole("heading", { level: 1 }).element();
			expect(h1.getAttribute("title")).toBe("Everyone who can sign in to this workspace.");
			const described = document.getElementById(h1.getAttribute("aria-describedby") ?? "");
			expect(described?.textContent).toBe("Everyone who can sign in to this workspace.");
			expect(rect(described as Element).width).toBeLessThanOrEqual(1);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("the count is plain secondary text, still in the heading's name", async () => {
		const { screen, q } = await mount({ density: "compact" });
		expect(q(".ca-page-shell__count .ca-badge")).toBeNull();
		expect(q(".ca-page-shell__count").textContent?.trim()).toBe("128");
		await expect
			.element(screen.getByRole("heading", { level: 1, name: "Users, 128" }))
			.toBeVisible();
	});

	it("the header block stays under the budget: 15% at 1440x900, 25% at 390x844", async () => {
		await mount({ density: "compact", withStatus: true });
		expect(auditLayout({ headerBudget: true })).toEqual([]);
		await mount({ density: "compact" }, 390, 844);
		expect(
			auditLayout({ headerBudget: true, mobile: true }).filter((m) => m.startsWith("header"))
		).toEqual([]);
	});

	it("the comfortable header of the same page goes over the phone budget", async () => {
		await mount(
			{
				withStatus: true,
				description:
					"Everyone who can sign in to this workspace, with their role, the teams they belong to and the last time they signed in.",
			},
			390,
			844
		);
		const out = auditLayout({ headerBudget: true, mobile: true });
		expect(
			out.some((m) => m.startsWith("header takes")),
			out.join("\n")
		).toBe(true);
	});

	it("warns for two filled actions and a description over 80 characters", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await mount({ density: "compact", filled: 2, description: "x".repeat(81) });
		const said = warn.mock.calls.map((c) => String(c[0])).join("\n");
		expect(said).toMatch(/one filled action/);
		expect(said).toMatch(/80 characters/);
	});
});

describe("PageShell filters and view (#1044)", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});

	it("no active filter: a Filters button and no chip row", async () => {
		const { screen, q } = await mount({ density: "compact", withFilters: true });
		const btn = screen.getByRole("button", { name: "Filters" });
		await expect.element(btn).toHaveAttribute("aria-expanded", "false");
		expect(q(".ca-page-shell__filters")).toBeNull();
		await userEvent.click(btn);
		await expect.element(screen.getByText("Status filter")).toBeVisible();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await userEvent.keyboard("{Escape}");
	});

	it("active filters: the count on the button and one row of removable chips", async () => {
		const onremove = vi.fn();
		const active = [
			{ id: "s", label: "Status: Open", onremove },
			{ id: "o", label: "Owner: Ana", onremove: () => {} },
		];
		const { screen, q } = await mount({ density: "compact", withFilters: true, active });
		await expect
			.element(screen.getByRole("button", { name: /^Filters/ }))
			.toHaveAccessibleName(/^Filters\s?, 2 active$/);
		const row = q(".ca-page-shell__filters");
		expect(row.getAttribute("role")).toBe("group");
		expect(rect(row).height).toBeLessThanOrEqual(36);
		await userEvent.click(screen.getByRole("button", { name: "Remove Status: Open" }));
		expect(onremove).toHaveBeenCalledOnce();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the view control sits on the header line, after the actions", async () => {
		const { screen, header } = await mount({ density: "compact", withView: true });
		const view = screen.getByRole("button", { name: "Board" }).element();
		const exp = screen.getByRole("button", { name: "Export" }).element();
		expect(rect(view).top).toBeGreaterThanOrEqual(rect(header).top);
		expect(rect(view).bottom).toBeLessThanOrEqual(rect(header).bottom);
		expect(rect(view).left).toBeGreaterThan(rect(exp).left);
	});
});
