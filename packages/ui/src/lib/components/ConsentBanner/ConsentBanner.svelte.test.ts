import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { createAnalytics, createConsent } from "../../analytics/index.js";
import { setLocale } from "../../i18n/index.js";
import ConsentBanner from "./ConsentBanner.svelte";

const KEY = "ca-consent";
beforeEach(() => localStorage.removeItem(KEY));
afterEach(() => setLocale("en"));

describe("ConsentBanner", () => {
	it("shows while undecided, with consent denied before the choice", async () => {
		const consent = createConsent();
		const screen = await render(ConsentBanner, { consent });
		await expect.element(screen.getByRole("region", { name: "Your privacy" })).toBeVisible();
		expect(consent.decided).toBe(false);
		expect(consent.choices).toEqual({ analytics: false, marketing: false });
		await checkA11y(screen.container);
	});

	it("Accept all grants every category and the banner goes away", async () => {
		const consent = createConsent();
		const screen = await render(ConsentBanner, { consent });
		await screen.getByRole("button", { name: "Accept all" }).click();
		expect(consent.choices).toEqual({ analytics: true, marketing: true });
		expect(screen.container.querySelector(".ca-consent")).toBeNull();
	});

	it("Reject all is a decision too: everything stays denied and the banner goes away", async () => {
		const consent = createConsent();
		const screen = await render(ConsentBanner, { consent });
		await screen.getByRole("button", { name: "Reject all" }).click();
		expect(consent.decided).toBe(true);
		expect(consent.choices).toEqual({ analytics: false, marketing: false });
		expect(screen.container.querySelector(".ca-consent")).toBeNull();
	});

	it("Customize lists the categories, with Necessary on and locked, and saves the draft", async () => {
		const consent = createConsent();
		const screen = await render(ConsentBanner, { consent });
		await screen.getByRole("button", { name: "Customize" }).click();
		await expect.element(screen.getByRole("checkbox", { name: "Necessary" })).toBeChecked();
		await expect.element(screen.getByRole("checkbox", { name: "Necessary" })).toBeDisabled();
		await expect.element(screen.getByRole("checkbox", { name: "Analytics" })).not.toBeChecked();
		await checkA11y(screen.container);
		await screen.getByRole("checkbox", { name: "Analytics" }).click();
		await screen.getByRole("button", { name: "Save choices" }).click();
		expect(consent.choices).toEqual({ analytics: true, marketing: false });
		expect(screen.container.querySelector(".ca-consent")).toBeNull();
	});

	it("Back returns to the first view without deciding", async () => {
		const consent = createConsent();
		const screen = await render(ConsentBanner, { consent });
		await screen.getByRole("button", { name: "Customize" }).click();
		await screen.getByRole("button", { name: "Back" }).click();
		await expect.element(screen.getByRole("button", { name: "Accept all" })).toBeVisible();
		expect(consent.decided).toBe(false);
	});

	it("does not come back after a choice: a new page load with the stored choice renders nothing", async () => {
		createConsent().reject();
		const consent = createConsent();
		const screen = await render(ConsentBanner, { consent });
		expect(screen.container.querySelector(".ca-consent")).toBeNull();
	});

	it("returns when the choice is withdrawn", async () => {
		const consent = createConsent();
		consent.accept();
		const screen = await render(ConsentBanner, { consent });
		expect(screen.container.querySelector(".ca-consent")).toBeNull();
		consent.reset();
		await expect.element(screen.getByRole("region", { name: "Your privacy" })).toBeVisible();
	});

	it("links to the privacy policy", async () => {
		const screen = await render(ConsentBanner, {
			consent: createConsent(),
			privacyHref: "/privacy",
		});
		await expect
			.element(screen.getByRole("link", { name: "Privacy policy" }))
			.toHaveAttribute("href", "/privacy");
		await checkA11y(screen.container);
	});

	it("speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(ConsentBanner, { consent: createConsent() });
		await expect.element(screen.getByRole("button", { name: "Aceitar todos" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Rejeitar todos" })).toBeVisible();
		await checkA11y(screen.container);
	});

	it("gates createAnalytics end to end: nothing before the click, events after Accept all", async () => {
		const consent = createConsent();
		const event = vi.fn();
		const analytics = createAnalytics({
			consent,
			events: { signup: ["method"] },
			transport: { event, consent: () => {} },
		});
		const screen = await render(ConsentBanner, { consent });
		expect(analytics.track("signup", { method: "email" })).toBe("no-consent");
		await screen.getByRole("button", { name: "Accept all" }).click();
		expect(analytics.track("signup", { method: "email" })).toBe("sent");
		expect(event).toHaveBeenCalledTimes(1);
	});
});
