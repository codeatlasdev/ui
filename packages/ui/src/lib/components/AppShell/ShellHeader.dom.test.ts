import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "./Shell.test.svelte";

/** happy-dom has no layout: the test reports a header's height itself. */
type Report = (el: Element, height: number) => void;
let report: Report;
const RealObserver = globalThis.ResizeObserver;
beforeEach(() => {
	const watched = new Map<Element, (height: number) => void>();
	globalThis.ResizeObserver = class {
		#callback: ResizeObserverCallback;
		constructor(callback: ResizeObserverCallback) {
			this.#callback = callback;
		}
		observe(target: Element) {
			watched.set(target, (blockSize) =>
				this.#callback(
					[
						{
							target,
							borderBoxSize: [{ blockSize, inlineSize: 360 }],
						} as unknown as ResizeObserverEntry,
					],
					this as unknown as ResizeObserver
				)
			);
		}
		unobserve() {}
		disconnect() {}
	} as unknown as typeof ResizeObserver;
	report = (el, height) => watched.get(el)?.(height);
});
afterEach(() => {
	globalThis.ResizeObserver = RealObserver;
});

const shellOf = (root: HTMLElement) => root.querySelector(".ca-shell") as HTMLElement;
const measured = (root: HTMLElement) => shellOf(root).style.getPropertyValue("--ca-shell-header-h");
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("AppShellLayout: the header's real height (#2213)", () => {
	for (const tallHeader of [false, true])
		it(`publishes it for ${tallHeader ? "a header of the app's own" : "the built-in header"}`, async () => {
			const { container } = render(Shell, { navigation: "sidebar", tallHeader });
			expect(measured(container)).toBe("");
			const header = container.querySelector(".ca-shell__mobile-header") as Element;
			report(header, 58.5);
			await settle();
			expect(measured(container)).toBe("58.5px");
			report(header, 0); // the desktop layout hides it: the stylesheet's own value again
			await settle();
			expect(measured(container)).toBe("");
		});
});

describe("AppShellLayout on a route no module matches (#2214)", () => {
	const current = (root: HTMLElement) => [...root.querySelectorAll("[aria-current]")];

	it("lights no tab and no sidebar item", async () => {
		const { container } = render(Shell, { navigation: "sidebar", pathname: "/account" });
		expect(current(container)).toEqual([]);
		expect(container.querySelector(".ca-bottom-nav__btn--active")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("keeps one tab stop in a collapsed sidebar", () => {
		const { container } = render(Shell, {
			navigation: "sidebar",
			pathname: "/account",
			collapsed: true,
		});
		expect(container.querySelectorAll('.ca-rail [tabindex="0"]').length).toBeGreaterThan(0);
		expect(current(container)).toEqual([]);
	});

	it("does not title the page after another module", () => {
		const { container } = render(Shell, { navigation: "sidebar", pathname: "/account" });
		expect(container.querySelector(".ca-mobile-header__title")?.textContent).toBe("");
		expect(shellOf(container).hasAttribute("data-ca-untitled")).toBe(true);
		const matched = render(Shell, { navigation: "sidebar" });
		expect(matched.container.querySelector(".ca-mobile-header__title")?.textContent).toBe("Deals");
		expect(shellOf(matched.container).hasAttribute("data-ca-untitled")).toBe(false);
	});

	it("lights a pressed tab before the route arrives", async () => {
		const { container } = render(Shell, { navigation: "sidebar", pathname: "/account" });
		const tab = container.querySelectorAll<HTMLElement>(".ca-bottom-nav__btn")[1] as HTMLElement;
		await click(tab);
		expect(tab.getAttribute("aria-current")).toBe("page");
	});
});
