import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/state.svelte";
import Harness from "./ErrorStates.test.svelte";

afterEach(() => setLocale("en"));

describe("QueryError", () => {
	it("shows a retry button that calls onretry and a heading, not a live region", async () => {
		const onretry = vi.fn();
		const screen = await render(Harness, { kind: "query", onretry });
		await expect
			.element(screen.getByRole("heading", { level: 2, name: "Couldn't load this" }))
			.toBeVisible();
		expect(screen.container.querySelector("[role=alert]")).toBeNull();
		// The announcement goes through the shared live region, outside the component.
		await expect
			.poll(() => document.querySelector("[aria-live=polite]")?.textContent)
			.toBe("Couldn't load this");
		await screen.getByRole("button", { name: "Try again" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("is a role=alert when it appears after interaction (alert)", async () => {
		const live = document.querySelector("[aria-live=polite]");
		if (live) live.textContent = "";
		const screen = await render(Harness, { kind: "query", onretry: () => {}, alert: true });
		// announce() writes on the next frame: two frames later it would have spoken.
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		expect(document.querySelector("[aria-live=polite]")?.textContent ?? "").toBe("");
		await expect.element(screen.getByRole("alert")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows the given message and has no retry button without onretry", async () => {
		const screen = await render(Harness, { kind: "query", error: { message: "Timeout 504" } });
		await expect.element(screen.getByText("Timeout 504")).toBeVisible();
		expect(screen.getByRole("button").elements().length).toBe(0);
	});

	it("keeps the height of the content it replaces and localizes (pt-BR)", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, {
			kind: "query",
			onretry: () => {},
			minHeight: "300px",
		});
		await expect.element(screen.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
		const root = screen.container.querySelector(".ca-error-page") as HTMLElement;
		expect(root.getBoundingClientRect().height).toBe(300);
	});
});

describe("RouteError", () => {
	it("is a page heading (h1) with the status and a retry that calls onretry", async () => {
		const onretry = vi.fn();
		const screen = await render(Harness, {
			kind: "route",
			onretry,
			error: { status: 503, message: "Backend down" },
		});
		await expect
			.element(screen.getByRole("heading", { level: 1, name: "Service unavailable" }))
			.toBeVisible();
		await expect.element(screen.getByText("Backend down")).toBeVisible();
		expect(screen.container.querySelector("[role=alert], [aria-live]")).toBeNull();
		await screen.getByRole("button", { name: "Try again" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("falls back to 500 when the error carries no status", async () => {
		const screen = await render(Harness, { kind: "route", error: {} });
		await expect.element(screen.getByText("500", { exact: true })).toBeVisible();
	});
});

describe("AccessDenied", () => {
	it("says 'No access' with status 403, not 404", async () => {
		const screen = await render(Harness, { kind: "access" });
		await expect.element(screen.getByRole("heading", { name: "No access" })).toBeVisible();
		await expect.element(screen.getByText("403", { exact: true })).toBeVisible();
		expect(screen.container.querySelector(".ca-error-page")?.getAttribute("data-status")).toBe(
			"403"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("says 'Sem acesso' in pt-BR and keeps the expected height", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { kind: "access", minHeight: "400px" });
		await expect.element(screen.getByRole("heading", { name: "Sem acesso" })).toBeVisible();
		const root = screen.container.querySelector(".ca-error-page") as HTMLElement;
		expect(root.getBoundingClientRect().height).toBe(400);
	});
});

describe("RequirePermission", () => {
	it("renders the denial instead of the children when not allowed", async () => {
		const screen = await render(Harness, { kind: "permission", allowed: false });
		await expect.element(screen.getByRole("heading", { name: "No access" })).toBeVisible();
		expect(screen.getByTestId("secret").elements().length).toBe(0);
	});

	it("renders the children when allowed", async () => {
		const screen = await render(Harness, { kind: "permission", allowed: true });
		await expect.element(screen.getByTestId("secret")).toBeVisible();
		expect(screen.container.querySelector(".ca-error-page")).toBeNull();
	});
});
