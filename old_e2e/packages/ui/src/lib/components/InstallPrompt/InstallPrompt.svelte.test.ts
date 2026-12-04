import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import { type InstallEvent, installRules } from "../../pwa/index.js";
import InstalledWelcome from "./InstalledWelcome.svelte";
import InstallGuide from "./InstallGuide.svelte";
import InstallPrompt from "./InstallPrompt.svelte";

const KEY = "ca-install-dismissed";

/** What Chromium fires: cancelable, with `prompt()` and `userChoice`. */
function installEvent(outcome: "accepted" | "dismissed" = "accepted") {
	const event = new Event("beforeinstallprompt", { cancelable: true });
	const prompt = vi.fn().mockResolvedValue(undefined);
	Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
	return { event, prompt };
}

beforeEach(() => {
	localStorage.removeItem(KEY);
	localStorage.removeItem("ca-install-rules");
	sessionStorage.clear();
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("InstallPrompt in Chromium", () => {
	it("renders nothing until the browser says the app is installable", async () => {
		const screen = await render(InstallPrompt, {});
		expect(screen.container.querySelector(".ca-install")).toBeNull();
	});

	it("shows the Install button after beforeinstallprompt, which it keeps from the mini-infobar", async () => {
		const screen = await render(InstallPrompt, {});
		const { event } = installEvent();
		dispatchEvent(event);
		await expect
			.element(screen.getByRole("button", { name: "Install", exact: true }))
			.toBeVisible();
		expect(event.defaultPrevented).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Install opens the native dialog and reports the choice, then hides", async () => {
		const onchoice = vi.fn();
		const screen = await render(InstallPrompt, { onchoice });
		const { event, prompt } = installEvent("accepted");
		dispatchEvent(event);
		await screen.getByRole("button", { name: "Install", exact: true }).click();
		expect(prompt).toHaveBeenCalledOnce();
		await vi.waitFor(() => expect(onchoice).toHaveBeenCalledWith("accepted"));
		await vi.waitFor(() => expect(screen.container.querySelector(".ca-install")).toBeNull());
	});

	it("dismissing hides it, remembers for dismissDays and calls ondismiss", async () => {
		const ondismiss = vi.fn();
		const screen = await render(InstallPrompt, { ondismiss, dismissDays: 7 });
		dispatchEvent(installEvent().event);
		await screen.getByRole("button", { name: "Dismiss install prompt" }).click();
		expect(ondismiss).toHaveBeenCalledOnce();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		const until = JSON.parse(localStorage.getItem(KEY) ?? "0");
		expect(until).toBeGreaterThan(Date.now() + 6.9 * 86_400_000);
		expect(until).toBeLessThan(Date.now() + 7.1 * 86_400_000);
	});

	it("stays hidden while a previous dismissal is still in force, and returns after it", async () => {
		localStorage.setItem(KEY, JSON.stringify(Date.now() + 60_000));
		const hidden = await render(InstallPrompt, {});
		dispatchEvent(installEvent().event);
		await tick();
		expect(hidden.container.querySelector(".ca-install")).toBeNull();
		hidden.unmount();

		localStorage.setItem(KEY, JSON.stringify(Date.now() - 1));
		const shown = await render(InstallPrompt, {});
		dispatchEvent(installEvent().event);
		await expect.element(shown.getByRole("button", { name: "Install", exact: true })).toBeVisible();
	});

	it("renders nothing when the app already runs installed (standalone)", async () => {
		const real = window.matchMedia.bind(window);
		vi.spyOn(window, "matchMedia").mockImplementation((q) =>
			q === "(display-mode: standalone)"
				? ({ ...real(q), matches: true } as MediaQueryList)
				: real(q)
		);
		const screen = await render(InstallPrompt, {});
		dispatchEvent(installEvent().event);
		await tick();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
	});

	it("hides on appinstalled and stops listening after unmount", async () => {
		const add = vi.spyOn(window, "addEventListener");
		const remove = vi.spyOn(window, "removeEventListener");
		const screen = await render(InstallPrompt, {});
		dispatchEvent(installEvent().event);
		await expect
			.element(screen.getByRole("button", { name: "Install", exact: true }))
			.toBeVisible();
		dispatchEvent(new Event("appinstalled"));
		await vi.waitFor(() => expect(screen.container.querySelector(".ca-install")).toBeNull());
		screen.unmount();
		for (const name of ["beforeinstallprompt", "appinstalled"])
			expect(remove.mock.calls.some(([n]) => n === name)).toBe(
				add.mock.calls.some(([n]) => n === name)
			);
	});
});

describe("InstallPrompt on iOS", () => {
	it("shows the Share-sheet steps and no Install button; axe passes", async () => {
		const screen = await render(InstallPrompt, { mode: "ios" });
		await expect.element(screen.getByText("Tap Share in the browser toolbar.")).toBeVisible();
		await expect.element(screen.getByText('Choose "Add to Home Screen".')).toBeVisible();
		expect(screen.container.querySelectorAll("[data-step]")).toHaveLength(3);
		await expect
			.element(screen.getByRole("button", { name: "Install", exact: true }))
			.not.toBeInTheDocument();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("is picked automatically from an iPhone user agent", async () => {
		vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
			"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"
		);
		const screen = await render(InstallPrompt, {});
		await expect.element(screen.getByText('Choose "Add to Home Screen".')).toBeVisible();
	});

	it("can be dismissed", async () => {
		const screen = await render(InstallPrompt, { mode: "ios" });
		await screen.getByRole("button", { name: "Dismiss install prompt" }).click();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		expect(localStorage.getItem(KEY)).not.toBeNull();
	});
});

const types = (fn: Mock) => (fn.mock.calls as [InstallEvent][]).map(([e]) => e.type);

/** Rules that are open right away: the tests below close one gate at a time. */
const open = (o: Parameters<typeof installRules>[0] = {}) =>
	installRules({ dwellMs: 0, sessions: 1, ...o });

describe("InstallPrompt funnel events (#1184)", () => {
	it("shown fires once, however many times the browser offers the install", async () => {
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { onevent });
		dispatchEvent(installEvent().event);
		await expect
			.element(screen.getByRole("button", { name: "Install", exact: true }))
			.toBeVisible();
		dispatchEvent(installEvent().event);
		await tick();
		expect(types(onevent)).toEqual(["shown"]);
	});

	it("reports the answer of the native dialog as accepted or dismissed", async () => {
		for (const outcome of ["accepted", "dismissed"] as const) {
			const onevent = vi.fn();
			const screen = await render(InstallPrompt, { onevent });
			dispatchEvent(installEvent(outcome).event);
			await screen.getByRole("button", { name: "Install", exact: true }).click();
			await vi.waitFor(() => expect(types(onevent)).toEqual(["shown", outcome]));
			screen.unmount();
		}
	});

	it("the close button is `later`", async () => {
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { onevent });
		dispatchEvent(installEvent().event);
		await screen.getByRole("button", { name: "Dismiss install prompt" }).click();
		expect(types(onevent)).toEqual(["shown", "later"]);
	});

	it("appinstalled fires installed", async () => {
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { onevent });
		dispatchEvent(installEvent().event);
		await expect
			.element(screen.getByRole("button", { name: "Install", exact: true }))
			.toBeVisible();
		dispatchEvent(new Event("appinstalled"));
		await vi.waitFor(() => expect(types(onevent)).toEqual(["shown", "installed"]));
	});

	it("opening the installed app fires standalone-open once per session", async () => {
		const real = window.matchMedia.bind(window);
		vi.spyOn(window, "matchMedia").mockImplementation((q) =>
			q === "(display-mode: standalone)"
				? ({ ...real(q), matches: true } as MediaQueryList)
				: real(q)
		);
		const onevent = vi.fn();
		const first = await render(InstallPrompt, { onevent });
		first.unmount();
		await render(InstallPrompt, { onevent });
		expect(types(onevent)).toEqual(["standalone-open"]);
		sessionStorage.clear();
		await render(InstallPrompt, { onevent });
		expect(types(onevent)).toEqual(["standalone-open", "standalone-open"]);
	});

	it("an android-app:// referrer counts as installed: nothing shows", async () => {
		vi.spyOn(document, "referrer", "get").mockReturnValue("android-app://com.acme.app/");
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { onevent });
		dispatchEvent(installEvent().event);
		await tick();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		expect(types(onevent)).toEqual(["standalone-open"]);
	});
});

describe("InstallPrompt rules (#1113)", () => {
	it("waits for the dwell time, then shows", async () => {
		vi.useFakeTimers();
		const start = Date.now();
		const rules = open({ dwellMs: 45_000, elapsed: () => Date.now() - start });
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { rules, onevent });
		dispatchEvent(installEvent().event);
		await vi.advanceTimersByTimeAsync(44_000);
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		await vi.advanceTimersByTimeAsync(1_000);
		expect(screen.container.querySelector(".ca-install")).not.toBeNull();
		expect(types(onevent)).toEqual(["shown"]);
	});

	it("stays hidden in the first session and shows in the second", async () => {
		const first = await render(InstallPrompt, { rules: installRules({ dwellMs: 0 }) });
		dispatchEvent(installEvent().event);
		await tick();
		expect(first.container.querySelector(".ca-install")).toBeNull();
		first.unmount();
		sessionStorage.clear();
		const second = await render(InstallPrompt, { rules: installRules({ dwellMs: 0 }) });
		dispatchEvent(installEvent().event);
		await expect
			.element(second.getByRole("button", { name: "Install", exact: true }))
			.toBeVisible();
	});

	it("a value moment shows it in the first session", async () => {
		const rules = installRules({ dwellMs: 0 });
		const screen = await render(InstallPrompt, { rules });
		dispatchEvent(installEvent().event);
		await tick();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		rules.valueMoment();
		await expect
			.element(screen.getByRole("button", { name: "Install", exact: true }))
			.toBeVisible();
	});

	it("Not now is `later` and hides it for 7 days", async () => {
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { rules: open(), onevent });
		dispatchEvent(installEvent().event);
		await screen.getByRole("button", { name: "Not now" }).click();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		expect(types(onevent)).toEqual(["shown", "later"]);
		const again = await render(InstallPrompt, { rules: open() });
		dispatchEvent(installEvent().event);
		await tick();
		expect(again.container.querySelector(".ca-install")).toBeNull();
		const state = JSON.parse(localStorage.getItem("ca-install-rules") ?? "{}");
		expect(state.snoozedUntil).toBeGreaterThan(Date.now() + 6.9 * 86_400_000);
		expect(state.snoozedUntil).toBeLessThan(Date.now() + 7.1 * 86_400_000);
	});

	it("a dismissed native dialog snoozes the banner, an accepted one does not", async () => {
		for (const [outcome, snoozed] of [
			["dismissed", true],
			["accepted", false],
		] as const) {
			localStorage.removeItem("ca-install-rules");
			sessionStorage.clear();
			const screen = await render(InstallPrompt, { rules: open() });
			dispatchEvent(installEvent(outcome).event);
			await screen.getByRole("button", { name: "Install", exact: true }).click();
			await vi.waitFor(() => expect(screen.container.querySelector(".ca-install")).toBeNull());
			const state = JSON.parse(localStorage.getItem("ca-install-rules") ?? "{}");
			expect(state.snoozedUntil > Date.now()).toBe(snoozed);
			screen.unmount();
		}
	});

	it("Don't show again is `never` and permanent", async () => {
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { rules: open(), onevent });
		dispatchEvent(installEvent().event);
		await screen.getByRole("button", { name: "Don't show again" }).click();
		expect(screen.container.querySelector(".ca-install")).toBeNull();
		expect(types(onevent)).toEqual(["shown", "never"]);
		expect(JSON.parse(localStorage.getItem("ca-install-rules") ?? "{}").never).toBe(true);
	});

	it("iOS steps follow the rules too, with the same two buttons and a clean axe run", async () => {
		const onevent = vi.fn();
		const screen = await render(InstallPrompt, { mode: "ios", rules: open(), onevent });
		await expect.element(screen.getByText('Choose "Add to Home Screen".')).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Not now" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Don't show again" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Not now" }).click();
		expect(types(onevent)).toEqual(["shown", "later"]);
	});

	it("the banner with rules passes axe", async () => {
		const screen = await render(InstallPrompt, { rules: open() });
		dispatchEvent(installEvent().event);
		await expect.element(screen.getByRole("button", { name: "Not now" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("InstallPrompt when the install call fails (#1113)", () => {
	it("frees the button and says so, then a retry works", async () => {
		const screen = await render(InstallPrompt, {});
		const { event, prompt } = installEvent();
		prompt.mockRejectedValueOnce(new DOMException("used", "InvalidStateError"));
		dispatchEvent(event);
		const button = screen.getByRole("button", { name: "Install", exact: true });
		await button.click();
		await expect.element(screen.getByText("Could not start the installation.")).toBeVisible();
		await expect.element(button).toBeEnabled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await button.click();
		await vi.waitFor(() => expect(prompt).toHaveBeenCalledTimes(2));
	});
});

// #1113: the steps are the ones of the browser and system detected, drawn on that browser's own screen.
describe("InstallGuide (#1113)", () => {
	const names = (c: HTMLElement) =>
		[...c.querySelectorAll(".ca-install-guide__where")].map((e) => e.textContent);
	const steps = (c: HTMLElement) =>
		[...c.querySelectorAll<HTMLElement>("[data-step]")].map((e) => e.dataset.step);

	it("Safari on an iPhone shows its own name, system and three steps", async () => {
		const screen = await render(InstallGuide, { env: { platform: "ios", browser: "safari" } });
		expect(steps(screen.container)).toEqual(["share", "add-home", "confirm-add"]);
		expect(new Set(names(screen.container))).toEqual(new Set(["Safari on iPhone"]));
		await expect.element(screen.getByText('Choose "Add to Home Screen".')).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Chrome on Windows shows the address-bar steps and never the iOS ones", async () => {
		const screen = await render(InstallGuide, { env: { platform: "windows", browser: "chrome" } });
		expect(steps(screen.container)).toEqual(["address-icon", "confirm-install"]);
		expect(new Set(names(screen.container))).toEqual(new Set(["Chrome on Windows"]));
		expect(screen.container.textContent).not.toMatch(/iPhone|Safari|Home Screen/);
		await expect
			.element(screen.getByText("Click the install icon at the end of the address bar."))
			.toBeVisible();
	});

	it("Samsung Internet on Android, in Portuguese", async () => {
		setLocale("pt-BR");
		const screen = await render(InstallGuide, { env: { platform: "android", browser: "samsung" } });
		expect(new Set(names(screen.container))).toEqual(new Set(["Samsung Internet no Android"]));
		await expect
			.element(screen.getByText("Abra o menu do navegador, os três pontos."))
			.toBeVisible();
		setLocale("en");
	});

	it("draws the screen of each step: a bar, a menu, a dialog", async () => {
		const screen = await render(InstallGuide, { env: { platform: "ios", browser: "safari" } });
		const kinds = [...screen.container.querySelectorAll<HTMLElement>(".ca-install-mock")].map(
			(e) => e.dataset.kind
		);
		expect(kinds).toEqual(["bar", "list", "dialog"]);
		for (const m of screen.container.querySelectorAll(".ca-install-mock"))
			expect(m.getAttribute("aria-hidden")).toBe("true");
	});

	it("a browser that cannot install shows nothing", async () => {
		const screen = await render(InstallGuide, { env: { platform: "macos", browser: "firefox" } });
		expect(screen.container.querySelector(".ca-install-guide")).toBeNull();
	});

	it("the steps are a carousel: Next moves to the next step", async () => {
		const screen = await render(InstallGuide, { env: { platform: "windows", browser: "edge" } });
		await screen.getByRole("button", { name: "Next slide" }).click();
		await vi.waitFor(() =>
			expect(
				screen.container.querySelectorAll('.ca-carousel__item[aria-hidden="true"]')
			).toHaveLength(1)
		);
	});
});

describe("InstalledWelcome (#1113)", () => {
	const standalone = () => {
		const real = window.matchMedia.bind(window);
		vi.spyOn(window, "matchMedia").mockImplementation((q: string) =>
			q.includes("display-mode: standalone")
				? ({
						matches: true,
						media: q,
						addEventListener() {},
						removeEventListener() {},
					} as unknown as MediaQueryList)
				: real(q)
		);
	};
	beforeEach(() => localStorage.removeItem("ca-install-welcomed"));

	it("says nothing in a browser tab", async () => {
		const screen = await render(InstalledWelcome, {});
		expect(screen.container.querySelector(".ca-install-welcome")).toBeNull();
	});

	it("shows once in the installed app, and closing it is remembered", async () => {
		standalone();
		const onclose = vi.fn();
		const screen = await render(InstalledWelcome, { onclose });
		await expect.element(screen.getByRole("region", { name: "App installed" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Got it" }).click();
		expect(onclose).toHaveBeenCalledOnce();
		expect(screen.container.querySelector(".ca-install-welcome")).toBeNull();
		screen.unmount();
		const again = await render(InstalledWelcome, {});
		expect(again.container.querySelector(".ca-install-welcome")).toBeNull();
	});
});
