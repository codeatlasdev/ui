import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Harness from "./AppShellTopNav.test.svelte";
import { readRuler } from "./top-split";

const shell = () => document.querySelector(".ca-shell") as HTMLElement;
const bar = () => document.querySelector(".ca-top-nav") as HTMLElement;
/** Labels of the modules on the bar, in order. */
const onBar = () =>
	[...document.querySelectorAll<HTMLElement>(".ca-top-nav__list a.ca-top-nav__link")].map(
		(a) => a.querySelector(".ca-top-nav__label")?.textContent
	);
const moreButton = () => document.querySelector(".ca-top-nav__more") as HTMLElement | null;
const inMenu = () =>
	[...document.querySelectorAll(".ca-top-nav__menu-label")].map((e) => e.textContent);
/** Waits for the measured split (the bar paints every module before the first measurement). */
const measured = () =>
	expect.poll(() => document.querySelector(".ca-top-nav__ruler")?.children.length).toBe(11);

describe("AppShellLayout navigation=top (#736)", () => {
	it("replaces the rail and panel with a bar of module links, current one marked", async () => {
		await page.viewport(1280, 800);
		const screen = await render(Harness, { pathname: "/m2/a" });
		await measured();
		expect(getComputedStyle(document.querySelector(".ca-sidebar") as HTMLElement).display).toBe(
			"none"
		);
		expect(bar()).toBeTruthy();
		const current = document.querySelector<HTMLElement>('.ca-top-nav__list [aria-current="page"]');
		expect(current?.getAttribute("aria-label")).toBe("Module 2");
		// the shell's own landmark and skip target are unchanged
		expect(document.querySelector("main#main")).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("publishes the bar height as the top inset and leaves no left offset", async () => {
		await page.viewport(1280, 800);
		await render(Harness, {});
		await measured();
		const probe = shell();
		expect(getComputedStyle(probe).getPropertyValue("--ca-shell-inset-top").trim()).toBe("52px");
		expect(getComputedStyle(probe).getPropertyValue("--ca-shell-inset-left").trim()).toBe("0px");
		const main = document.querySelector(".ca-main") as HTMLElement;
		expect(main.getBoundingClientRect().left).toBe(0);
		expect(bar().getBoundingClientRect().height).toBe(52);
	});

	it("hands over to the mobile header and the bottom navigation below 900px", async () => {
		await page.viewport(390, 844);
		await render(Harness, {});
		expect(
			getComputedStyle(document.querySelector(".ca-shell__desktop-header") as HTMLElement).display
		).toBe("none");
		expect(
			getComputedStyle(document.querySelector(".ca-shell__mobile-header") as HTMLElement).display
		).not.toBe("none");
		await expect.element(page.getByRole("button", { name: "Module 0" })).toBeVisible();
		expect(getComputedStyle(shell()).getPropertyValue("--ca-shell-inset-top").trim()).not.toBe(
			"0px"
		);
	});

	it("keeps primary modules on the bar and sends moreOnly ones to More", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { pathname: "/m0/a" });
		await measured();
		await expect.poll(() => moreButton()).not.toBeNull();
		const shown = onBar();
		for (let i = 0; i < 6; i++) expect(shown).toContain(`Module ${i}`);
		expect(shown).not.toContain("Module 8");
		expect(shown).not.toContain("Module 9");
		moreButton()?.click();
		await expect.poll(() => inMenu()).toContain("Module 8");
		expect(inMenu()).toContain("Module 9");
	});

	it("keeps a moreOnly module on the bar while it is the current one, at any width", async () => {
		for (const width of [1280, 1024]) {
			await page.viewport(width, 800);
			const screen = await render(Harness, { pathname: "/m8/a" });
			await measured();
			expect(onBar()).toContain("Module 8");
			expect(inMenu()).not.toContain("Module 8");
			screen.unmount();
		}
	});

	it("drops non-primary modules first when the bar is short, and never the primary ones", async () => {
		await page.viewport(1024, 800);
		await render(Harness, { pathname: "/m0/a" });
		await measured();
		await expect.poll(() => moreButton()).not.toBeNull();
		const shown = onBar();
		for (let i = 0; i < 6; i++) expect(shown).toContain(`Module ${i}`);
		expect(shown).not.toContain("Module 9");
	});

	it("a short bar keeps the first primary modules and drops the later ones", async () => {
		await page.viewport(1000, 800);
		await render(Harness, { pathname: "/m0/a", squeeze: true });
		await measured();
		await expect.poll(() => onBar().length).toBeLessThan(6);
		const shown = onBar();
		expect(shown[0]).toBe("Module 0");
		expect(shown).not.toContain("Module 6");
		expect(shown).not.toContain("Module 7");
		expect(shown).toEqual(shown.map((_, i) => `Module ${i}`));
	});

	it("settles on the same split after repeated resizes", async () => {
		await render(Harness, { pathname: "/m1/a" });
		// A ResizeObserver batch lands after the viewport call returns: wait for the bar to show the width's split.
		const at = async (w: number, want?: string) => {
			await page.viewport(w, 800);
			await settled();
			if (want) await expect.poll(() => JSON.stringify(onBar())).toBe(want);
			return JSON.stringify(onBar());
		};
		await at(1280);
		await expect.poll(() => onBar().length).toBe(8);
		const wide = JSON.stringify(onBar());
		await at(920);
		await expect.poll(() => onBar().length).toBeLessThan(8);
		const narrow = JSON.stringify(onBar());
		for (let i = 0; i < 3; i++) {
			await at(390);
			await at(1280, wide);
			await at(920, narrow);
		}
	});

	it("shows a dot on More and a capped count in its name for the markers inside it", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { badges: { 8: 70, 9: 40 } });
		await measured();
		await expect.poll(() => moreButton()).not.toBeNull();
		expect(moreButton()?.getAttribute("aria-label")).toBe("More, 99+ unread");
		expect(moreButton()?.querySelector(".ca-top-nav__dot")).not.toBeNull();
	});

	it("a plain click on a link goes to onNavigate with the module's first path", async () => {
		await page.viewport(1280, 800);
		const onNavigate = vi.fn();
		await render(Harness, { onNavigate });
		await measured();
		await page.getByRole("link", { name: "Module 3" }).click();
		expect(onNavigate).toHaveBeenCalledWith("/m3/a");
	});

	it("navigation unset keeps the rail", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { navigation: "rail" });
		expect(getComputedStyle(document.querySelector(".ca-sidebar") as HTMLElement).display).not.toBe(
			"none"
		);
	});
});

describe("readRuler (#736)", () => {
	const rig = (hidden: boolean) => {
		const bar = document.createElement("div");
		bar.style.cssText = `width: 300px; ${hidden ? "display: none" : ""}`;
		const ruler = document.createElement("ul");
		ruler.style.cssText = "display: flex; gap: 4px; list-style: none; padding: 0";
		for (const w of [60, 80, 50]) {
			const li = document.createElement("li");
			li.style.width = `${w}px`;
			ruler.append(li);
		}
		bar.append(ruler);
		document.body.append(bar);
		return { bar, ruler, done: () => bar.remove() };
	};

	it("reads item widths, the last cell as More, the gap and the bar width", () => {
		const { bar, ruler, done } = rig(false);
		expect(readRuler(bar, ruler, 2)).toEqual({
			widths: [60, 80],
			moreWidth: 50,
			gap: 4,
			room: 300,
		});
		expect(readRuler(bar, ruler, 5)).toBeNull();
		done();
	});

	it("reads nothing from a bar that is not laid out", () => {
		const { bar, ruler, done } = rig(true);
		expect(readRuler(bar, ruler, 2)).toBeNull();
		done();
	});
});
