import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { reduceMotion, resetMedia } from "../../../tests/media";
import { settled } from "../../../tests/settled";
import { setLocale } from "../i18n/index.js";
import Harness from "./HelpOffer.test.svelte";
import type { StruggleKind } from "./struggle.js";
import { createSessionGate } from "./struggle.js";

beforeAll(() => setLocale("pt-BR"));
afterAll(() => setLocale("en"));
afterEach(async () => {
	sessionStorage.clear();
	await resetMedia();
});

const stuck = () => q<HTMLButtonElement>(document.body, "#stuck");
const hammer = (n = 3) => {
	for (let i = 0; i < n; i++) stuck().click();
};
const submit = () => q<HTMLFormElement>(document.body, "#form").requestSubmit();
/** One frame: what a click or a refused submit queued has run. */
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const offer = () => document.querySelector(".ca-help-offer");

describe("HelpOffer with the detector on the page", () => {
	it("three fast clicks on one button offer help, in words from the table", async () => {
		await render(Harness);
		hammer();
		await expect.poll(offer).not.toBeNull();
		await expect.element(page.getByRole("region", { name: "Ajuda" })).toBeVisible();
		expect(offer()?.textContent).toContain("Parece que isso não está respondendo");
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("two clicks offer nothing", async () => {
		await render(Harness);
		hammer(2);
		await frame();
		expect(offer()).toBeNull();
	});

	it("two refused submits of one form offer help filling it in", async () => {
		const seen: StruggleKind[] = [];
		await render(Harness, { seen });
		submit();
		await frame();
		expect(offer()).toBeNull();
		submit();
		await expect.poll(offer).not.toBeNull();
		expect(seen).toEqual(["invalid-submit"]);
		expect(offer()?.textContent).toContain("campos precisam de ajuste");
	});

	it("a submit that passes in between starts the count over", async () => {
		await render(Harness);
		submit();
		await frame();
		const input = q<HTMLInputElement>(document.body, "input");
		input.value = "a@b.co";
		q<HTMLInputElement>(document.body, "[name=phone]").value = "11";
		submit();
		await frame();
		input.value = "";
		submit();
		await frame();
		expect(offer()).toBeNull();
	});

	it("with a session gate the offer shows once, even after being dismissed", async () => {
		const seen: StruggleKind[] = [];
		await render(Harness, { gate: createSessionGate(), seen });
		hammer();
		await expect.poll(offer).not.toBeNull();
		await page.getByRole("button", { name: "Agora não" }).click();
		await expect.poll(offer).toBeNull();
		hammer();
		await frame();
		expect(offer()).toBeNull();
		expect(seen).toHaveLength(1);
	});

	it("taking the offer reports which signal it was; Escape dismisses", async () => {
		const onaccept = vi.fn();
		await render(Harness, { onaccept });
		hammer();
		await expect.poll(offer).not.toBeNull();
		await page.getByRole("button", { name: "Pedir ajuda" }).click();
		expect(onaccept).toHaveBeenCalledWith("rage-click");
		(page.getByRole("button", { name: "Agora não" }).element() as HTMLElement).focus();
		await userEvent.keyboard("{Escape}");
		await expect.poll(offer).toBeNull();
	});

	it("the card is left out of a screenshot and never takes focus", async () => {
		await render(Harness);
		stuck().focus();
		hammer();
		await expect.poll(offer).not.toBeNull();
		expect(offer()?.hasAttribute("data-ca-feedback-exclude")).toBe(true);
		expect(document.activeElement).toBe(stuck());
	});

	it("reduced motion: the card does not animate in", async () => {
		await reduceMotion();
		await render(Harness);
		hammer();
		await expect.poll(offer).not.toBeNull();
		expect((offer() as Element).getAnimations()).toHaveLength(0);
	});
});
