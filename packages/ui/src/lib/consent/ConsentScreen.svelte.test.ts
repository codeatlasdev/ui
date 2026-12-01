import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { reduceMotion, resetMedia, touchScreen } from "../../../tests/media";
import { setLocale } from "../i18n/index.js";
import Harness from "./ConsentScreen.test.svelte";

beforeAll(() => setLocale("pt-BR"));
afterAll(() => setLocale("en"));
afterEach(resetMedia);

describe("ConsentScreen", () => {
	it("shows both sides, the return host and the publisher", async () => {
		const screen = await render(Harness);
		await expect
			.element(screen.getByRole("heading", { level: 1, name: "Conectar Claude ao Wi" }))
			.toBeVisible();
		await expect.element(screen.getByRole("img", { name: "Claude para Wi" })).toBeVisible();
		await expect.element(screen.getByText("claude.ai")).toBeVisible();
		await expect.element(screen.getByText("anthropic.com")).toBeVisible();
		await expect.element(screen.getByText("Organização: Acme")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("each permission says its risk in words", async () => {
		const screen = await render(Harness);
		const items = [...screen.container.querySelectorAll(".ca-perms__item")];
		expect(items.map((i) => i.getAttribute("data-risk"))).toEqual(["low", "medium", "high"]);
		await expect.element(screen.getByText("Risco baixo")).toBeVisible();
		await expect.element(screen.getByText("Risco médio")).toBeVisible();
		await expect.element(screen.getByText("Risco alto")).toBeVisible();
		await expect.element(screen.getByText("Remove itens sem volta.")).toBeVisible();
	});

	it("a verified app has no warning; an unverified one names its host", async () => {
		const ok = await render(Harness);
		expect(ok.container.querySelector(".ca-unverified")).toBeNull();
		await ok.unmount();
		const screen = await render(Harness, { verified: false });
		const note = screen.getByRole("note");
		const text = (note.element() as HTMLElement).textContent ?? "";
		expect(text).toContain("App não verificado");
		expect(text).toContain("claude.ai não está na lista");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Allow and Deny call their handlers once", async () => {
		const onallow = vi.fn();
		const ondeny = vi.fn();
		const screen = await render(Harness, { onallow, ondeny });
		await screen.getByRole("button", { name: "Permitir" }).click();
		expect(onallow).toHaveBeenCalledOnce();
		expect(ondeny).not.toHaveBeenCalled();
		await screen.getByRole("button", { name: "Negar" }).click();
		expect(ondeny).toHaveBeenCalledOnce();
	});

	it("working waits: Allow is busy and Deny is off", async () => {
		const screen = await render(Harness, { status: "working" });
		await expect.element(screen.getByRole("button", { name: "Negar" })).toBeDisabled();
		await expect.element(screen.getByRole("button", { name: "Permitir" })).toBeDisabled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("success replaces the form with the message and no buttons", async () => {
		const screen = await render(Harness, { status: "success" });
		await expect
			.element(screen.getByText("Claude conectado. Levando você de volta…"))
			.toBeVisible();
		expect(screen.container.querySelectorAll("button")).toHaveLength(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("reduced motion: the connector and the check do not animate", async () => {
		await reduceMotion();
		const idle = await render(Harness);
		expect(q(idle.container, ".ca-applink__dot").getAnimations()).toHaveLength(0);
		await idle.unmount();
		const done = await render(Harness, { status: "success" });
		expect(q(done.container, ".ca-consent__check").getAnimations()).toHaveLength(0);
	});

	it("moving: the connector runs while a decision is pending", async () => {
		const screen = await render(Harness);
		expect(q(screen.container, ".ca-applink__dot").getAnimations().length).toBeGreaterThan(0);
	});

	it("at 390 px nothing overflows and both actions are reachable", async () => {
		await touchScreen();
		const screen = await render(Harness, { verified: false });
		const page = document.documentElement;
		expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
		await expect.element(screen.getByRole("button", { name: "Permitir" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Negar" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
