import { beforeEach, describe, expect, it, vi } from "vitest";
import { page as view } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "../utils/OverlayHistoryHarness.test.svelte";
import { defineRoutes } from "../utils/routes.js";

const mocks = vi.hoisted(() => ({
	goto: vi.fn(async () => {}),
	page: { url: new URL("http://localhost/propostas/12") },
}));
vi.mock("$app/navigation", () => ({
	goto: mocks.goto,
	afterNavigate: () => {},
	beforeNavigate: () => {},
}));
vi.mock("$app/state", () => ({ page: mocks.page, navigating: {} }));

const { useAppBack } = await import("./app-back.svelte.js");
const { trackNavigation } = await import("./navigation-depth.js");

const routes = defineRoutes({
	"/propostas": { title: "Propostas", tab: true },
	"/propostas/:id": { title: "Proposta", parent: "/propostas" },
});
const at = (path: string) => (mocks.page.url = new URL(path, "http://localhost"));

beforeEach(() => {
	trackNavigation("popstate", -100);
	mocks.goto.mockClear();
	at("/propostas/12");
});

describe("useAppBack (#1103)", () => {
	it("closes an open overlay and leaves the URL alone", async () => {
		const screen = await render(Harness, {});
		await view.getByRole("button", { name: "Open sheet" }).click();
		await expect.element(view.getByRole("dialog", { name: "Filters" })).toBeVisible();
		trackNavigation("link");
		const back = vi.spyOn(history, "back").mockImplementation(() => {});
		expect(useAppBack(routes).back().kind).toBe("overlay");
		await expect.poll(() => view.getByRole("dialog").elements().length).toBe(0);
		expect(back).not.toHaveBeenCalled();
		expect(mocks.goto).not.toHaveBeenCalled();
		back.mockRestore();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("steps back in the app history when there is one", () => {
		trackNavigation("link");
		const back = vi.spyOn(history, "back").mockImplementation(() => {});
		expect(useAppBack(routes).back().kind).toBe("history");
		expect(back).toHaveBeenCalledOnce();
		expect(mocks.goto).not.toHaveBeenCalled();
		back.mockRestore();
	});

	it("goes to the declared parent on a direct entry, replacing the entry", () => {
		const back = vi.spyOn(history, "back");
		expect(useAppBack(routes).back().kind).toBe("parent");
		expect(mocks.goto).toHaveBeenCalledWith("/propostas", { replaceState: true });
		expect(back).not.toHaveBeenCalled();
		back.mockRestore();
	});

	it("does nothing on a tab root without history", () => {
		at("/propostas");
		const nav = useAppBack(routes);
		expect(nav.shows).toBe(false);
		expect(nav.back().kind).toBe("none");
		expect(mocks.goto).not.toHaveBeenCalled();
	});

	it("shows below a tab root", () => {
		expect(useAppBack(routes).shows).toBe(true);
	});
});
