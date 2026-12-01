import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { setLocale } from "../i18n/index.js";
import Harness from "./Commerce.test.svelte";

afterEach(() => setLocale("en"));
const polite = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";
const nbsp = (s: string) => s.replace(/\s/g, " ");

describe("QtyStepper (#1143)", () => {
	it("steps by the multiple and stops at the minimum and the maximum", async () => {
		const onchange = vi.fn();
		const screen = await render(Harness, { qty: 6, min: 6, multiple: 6, max: 18, onchange });
		const value = () => q(screen.container, '[data-testid="value"]').textContent;
		await screen.getByRole("button", { name: "Boxes: increase" }).click();
		expect(value()).toBe("12");
		await screen.getByRole("button", { name: "Boxes: increase" }).click();
		await screen.getByRole("button", { name: "Boxes: increase" }).click();
		expect(value()).toBe("18");
		await screen.getByRole("button", { name: "Boxes: decrease" }).click();
		await screen.getByRole("button", { name: "Boxes: decrease" }).click();
		await screen.getByRole("button", { name: "Boxes: decrease" }).click();
		expect(value()).toBe("6");
		expect(onchange.mock.calls.map((c) => c[0])).toEqual([12, 18, 12, 6]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a typed number is rounded to the grid when the field is left, and the rule is announced", async () => {
		const screen = await render(Harness, { qty: 6, min: 6, multiple: 6 });
		const field = screen.getByRole("spinbutton", { name: "Boxes" });
		await field.fill("13");
		await userEvent.keyboard("{Enter}");
		expect(q(screen.container, '[data-testid="value"]').textContent).toBe("12");
		await expect.poll(polite).toContain("Sold in multiples of 6");
		await expect.element(field).toHaveValue("12");
	});

	it("a value under the minimum goes back to the minimum", async () => {
		const screen = await render(Harness, { qty: 3, min: 3 });
		await screen.getByRole("spinbutton", { name: "Boxes" }).fill("0");
		await userEvent.keyboard("{Enter}");
		expect(q(screen.container, '[data-testid="value"]').textContent).toBe("3");
	});

	it("arrow keys step, and a press at a bound says why nothing moved", async () => {
		const screen = await render(Harness, { qty: 1, min: 1, max: 2 });
		const field = screen.getByRole("spinbutton", { name: "Boxes" });
		await field.click();
		await userEvent.keyboard("{ArrowUp}");
		expect(q(screen.container, '[data-testid="value"]').textContent).toBe("2");
		await userEvent.keyboard("{ArrowUp}");
		await expect.poll(polite).toContain("Maximum 2");
		await userEvent.keyboard("{ArrowDown}{ArrowDown}");
		await expect.poll(polite).toContain("Minimum 1");
	});

	it("is translated: buttons and the multiple hint", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { qty: 2, multiple: 2 });
		await expect.element(screen.getByRole("button", { name: "Boxes: aumentar" })).toBeVisible();
		await expect.element(screen.getByText("Vendido em múltiplos de 2")).toBeInTheDocument();
	});
});

describe("PriceTiers (#1143)", () => {
	it("marks the tier of the current quantity and follows it as the quantity changes", async () => {
		const screen = await render(Harness, { qty: 1 });
		const current = () => screen.container.querySelectorAll(".ca-price-tiers [data-current]");
		expect(current()).toHaveLength(1);
		expect(current()[0].textContent).toContain("1 to 9");
		await screen.getByRole("spinbutton", { name: "Boxes" }).fill("10");
		await userEvent.keyboard("{Enter}");
		expect(current()).toHaveLength(1);
		expect(current()[0].textContent).toContain("10 to 49");
		expect(current()[0].getAttribute("aria-current")).toBe("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows the server prices unchanged, with the unit", async () => {
		const screen = await render(Harness, { qty: 60 });
		const rows = [...screen.container.querySelectorAll(".ca-price-tiers__row")].map((r) =>
			nbsp(r.textContent ?? "")
		);
		expect(rows[0]).toContain("R$ 10,00 per box");
		expect(rows[2]).toContain("50 or more");
		expect(rows[2]).toContain("R$ 8,00");
		expect(
			screen.container.querySelectorAll(".ca-price-tiers [data-current]")[0].textContent
		).toContain("50 or more");
	});
});

describe("FreeShippingBar (#1143)", () => {
	it("says what is missing in reais and reaches full at the threshold", async () => {
		const screen = await render(Harness, { subtotal: 7690 });
		await expect.element(screen.getByText(/Add R\$.23,10 more for free shipping/)).toBeVisible();
		const bar = screen.getByRole("progressbar", { name: "Progress to free shipping" });
		await expect.element(bar).toHaveAttribute("aria-valuenow", "77");
		await screen.getByRole("button", { name: "Reach" }).click();
		await expect.poll(polite).toBe("You get free shipping");
		await expect.element(screen.getByText("You get free shipping")).toBeVisible();
		await expect.element(bar).toHaveAttribute("aria-valuenow", "100");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("does not announce on first render, and speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { subtotal: 10000 });
		await expect.element(screen.getByText("Você ganhou frete grátis")).toBeVisible();
		// announce() speaks a frame later: wait two frames, then it must still be silent.
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
		expect(polite()).toBe("");
	});
});

describe("CartSummary (#1143)", () => {
	it("shows every amount as given: free, a discount with its minus, text, the server total", async () => {
		const screen = await render(Harness, {});
		const rows = Object.fromEntries(
			[...screen.container.querySelectorAll(".ca-cart-summary__row")].map((r) => [
				r.querySelector("dt")?.firstChild?.textContent?.trim(),
				nbsp(r.querySelector("dd")?.textContent ?? ""),
			])
		);
		expect(rows.Items).toBe("R$ 129,00");
		expect(rows.Shipping).toBe("Free");
		expect(rows.Coupon).toBe("-R$ 10,00");
		expect(rows.Tax).toBe("At checkout");
		// 129 - 10 would be 119: the total is the server's, whatever it is.
		expect(rows.Total).toBe("R$ 119,00");
		await expect.element(screen.getByText("SPRING10")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Checkout" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("ProductCard (#1143)", () => {
	it("one named link, the old price read as 'was', and an add button named for the product", async () => {
		const onadd = vi.fn();
		const screen = await render(Harness, { onadd });
		expect(screen.getByRole("link").elements()).toHaveLength(1);
		await expect
			.element(screen.getByRole("link", { name: "Oak table" }))
			.toHaveAttribute("href", "/p/oak");
		const card = q(screen.container, ".ca-product-card");
		expect(nbsp(q(card, ".ca-product-card__now").textContent ?? "")).toBe("R$ 1.299,00");
		expect(nbsp(q(card, ".ca-product-card__was").textContent ?? "")).toContain("was R$ 1.599,00");
		await screen.getByRole("button", { name: "Add to cart (Oak table)" }).click();
		expect(onadd).toHaveBeenCalledOnce();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the link covers the whole card", async () => {
		const screen = await render(Harness, {});
		const card = q(screen.container, ".ca-product-card").getBoundingClientRect();
		const link = q(screen.container, ".ca-product-card__link");
		const after = getComputedStyle(link, "::after");
		expect(after.position).toBe("absolute");
		const hit = document.elementFromPoint(card.left + 4, card.top + 4);
		expect(
			hit === link ||
				hit?.closest(".ca-product-card__link") === link ||
				hit?.closest(".ca-product-card__media") !== null
		).toBe(true);
	});
});

describe("states (#1143)", () => {
	it("an unavailable card says so on its button and does not add", async () => {
		const onadd = vi.fn();
		const screen = await render((await import("./ProductCard.svelte")).default, {
			props: { title: "Oak table", priceCents: 100, unavailable: true, onadd },
		});
		const btn = screen.getByRole("button", { name: /Unavailable/ });
		await btn.click({ force: true });
		expect(onadd).not.toHaveBeenCalled();
		await expect.element(btn).toHaveAttribute("aria-disabled", "true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a loading summary is busy and keeps its figures readable", async () => {
		const screen = await render((await import("./CartSummary.svelte")).default, {
			props: {
				lines: [{ label: "Items", amountCents: 100 }],
				total: { amountCents: 100 },
				loading: true,
			},
		});
		expect(q(screen.container, ".ca-cart-summary").getAttribute("aria-busy")).toBe("true");
		await expect.element(screen.getByText("Updating totals")).toBeInTheDocument();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a disabled stepper cannot change and passes a11y", async () => {
		const screen = await render((await import("./QtyStepper.svelte")).default, {
			props: { value: 2, disabled: true },
		});
		await expect.element(screen.getByRole("button", { name: "Quantity: increase" })).toBeDisabled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
