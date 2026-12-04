import { describe, expect, it, vi } from "vitest";
import { page as view } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";

const mocks = vi.hoisted(() => ({ page: { url: new URL("http://localhost/propostas/12/itens") } }));
vi.mock("$app/state", () => ({ page: mocks.page, navigating: {} }));

const { default: Harness } = await import("./RouteBreadcrumbs.test.svelte");
const crumbs = () => view.getByRole("navigation", { name: /breadcrumb/i });

describe("useBreadcrumbs with a route registry (#1180)", () => {
	it("lists the ancestors by registered title, the current one last", async () => {
		const screen = await render(Harness, {});
		await expect
			.element(crumbs().getByRole("link", { name: "Propostas" }))
			.toHaveAttribute("href", "/propostas");
		await expect
			.element(crumbs().getByRole("link", { name: "Proposta 12" }))
			.toHaveAttribute("href", "/propostas/12");
		await expect.element(crumbs().getByText("Itens")).toHaveAttribute("aria-current", "page");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("follows a renamed route title", async () => {
		const screen = await render(Harness, {});
		(screen.component as unknown as { rename: (t: string) => void }).rename("Orçamentos");
		await expect.element(crumbs().getByRole("link", { name: "Orçamentos" })).toBeVisible();
		expect(crumbs().getByRole("link", { name: "Propostas" }).elements()).toHaveLength(0);
	});
});
