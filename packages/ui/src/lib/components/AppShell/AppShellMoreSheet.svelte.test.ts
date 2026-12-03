import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./AppShellMoreSheet.test.svelte";

const bar = () => page.getByRole("navigation", { name: "Module navigation" }).last();
const labels = () =>
	bar()
		.getByRole("button")
		.elements()
		.map((b) => b.textContent?.trim());

describe("AppShellLayout mobile tabs (#1238)", () => {
	it("bottomNavTabs chooses the bar and the rest go to More", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { tabs: ["ajustes", "painel", "pedidos", "metas"] });
		expect(labels()).toEqual(["Ajustes", "Painel", "Pedidos", "Metas", "More"]);
	});

	it("selecting a chosen tab navigates to its module", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onNavigate = vi.fn();
		await render(Harness, { tabs: ["ajustes", "painel"], onNavigate });
		await bar().getByRole("button", { name: "Ajustes" }).click();
		expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/ajustes/a");
	});

	it("moreSheet receives every module, the active one and a close", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { sheet: "probe", tabs: ["painel", "clientes"], pathname: "/metas/a" });
		await bar().getByRole("button", { name: "More" }).click();
		await expect
			.element(page.getByTestId("all"))
			.toHaveTextContent("Painel,Clientes,Pedidos,Avisos,Metas,Ajustes");
		await expect
			.element(page.getByTestId("rest"))
			.toHaveTextContent("Pedidos,Avisos,Metas,Ajustes");
		await expect.element(page.getByTestId("active")).toHaveTextContent("Metas");
		await page.getByRole("button", { name: "Close probe" }).click();
		await expect.element(page.getByRole("dialog", { name: "Probe" })).not.toBeInTheDocument();
	});
});

describe("NavMoreSheet grouped list (#1175, #1239)", () => {
	async function openGroups(props: Record<string, unknown> = {}) {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { groups: true, tabs: ["painel"], ...props });
		await bar().getByRole("button", { name: "More" }).click();
		const dialog = page.getByRole("dialog", { name: "More" });
		await expect.element(dialog).toBeVisible();
		await settled();
		return { screen, dialog };
	}

	it("lists the groups under their titles, not the grid of modules", async () => {
		const { screen, dialog } = await openGroups();
		await expect.element(dialog.getByRole("heading", { name: "Painel" })).toBeVisible();
		await expect.element(dialog.getByRole("heading", { name: "Ajuda" })).toBeVisible();
		expect(dialog.getByRole("link").elements()).toHaveLength(7);
		expect(dialog.getByRole("button", { name: "Clientes" }).elements()).toHaveLength(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("nests the sections of a group under it, one heading level down", async () => {
		const { screen, dialog } = await openGroups();
		const group = dialog.getByRole("region", { name: "Vendas" });
		await expect.element(group.getByRole("heading", { name: "Funil", level: 4 })).toBeVisible();
		await expect.element(group.getByRole("link", { name: /Cupons/ })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows a row's description under its label and reads it after the name", async () => {
		const { dialog } = await openGroups();
		const link = dialog.getByRole("link", { name: "Negócios" });
		await expect.element(link).toHaveAccessibleDescription("Etapas e valores");
		const label = link.element().querySelector(".ca-nav-more__label") as HTMLElement;
		const desc = link.element().querySelector(".ca-nav-more__desc") as HTMLElement;
		expect(desc.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			label.getBoundingClientRect().bottom - 1
		);
	});

	it("draws every row at least 56px tall with the badge at the end", async () => {
		const { dialog } = await openGroups();
		for (const row of dialog.getByRole("link").elements())
			expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(56);
		const row = dialog.getByRole("link", { name: /Devoluções/ }).element();
		const badge = row.querySelector(".ca-nav-more__badge") as HTMLElement;
		expect(badge.textContent).toContain("3");
		expect(badge.getBoundingClientRect().right).toBeGreaterThan(
			(row.querySelector(".ca-nav-more__label") as HTMLElement).getBoundingClientRect().right
		);
		await expect
			.element(dialog.getByRole("link", { name: /^Devoluções\s*, 3 aguardando$/ }))
			.toBeVisible();
	});

	it("marks the row of the current route with aria-current", async () => {
		const { dialog } = await openGroups({ pathname: "/devolucoes/12" });
		await expect
			.element(dialog.getByRole("link", { name: /Devoluções/ }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(dialog.getByRole("link", { name: /Visão geral/ }))
			.not.toHaveAttribute("aria-current");
	});

	it("routes a click through onNavigate and closes the sheet", async () => {
		const onNavigate = vi.fn();
		const { dialog } = await openGroups({ onNavigate });
		await dialog.getByRole("link", { name: /Novidades/ }).click();
		expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/novidades");
		await expect.element(page.getByRole("dialog", { name: "More" })).not.toBeInTheDocument();
	});

	it("opens an external link in a new tab, named as such, without routing", async () => {
		const onNavigate = vi.fn();
		const { dialog } = await openGroups({ onNavigate });
		const link = dialog.getByRole("link", { name: /Documentação/ });
		await expect.element(link).toHaveAttribute("target", "_blank");
		await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");
		await expect
			.element(dialog.getByRole("link", { name: "Documentação (opens in a new tab)" }))
			.toBeVisible();
		let routed = true;
		const guard = (e: Event) => {
			routed = !e.defaultPrevented;
			e.preventDefault();
		};
		document.addEventListener("click", guard);
		link.element().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
		document.removeEventListener("click", guard);
		expect(routed).toBe(true);
		expect(onNavigate).not.toHaveBeenCalled();
	});
});
