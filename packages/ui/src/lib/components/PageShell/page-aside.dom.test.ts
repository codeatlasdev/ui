import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import Harness from "./PageAside.test.svelte";

// #1831: the companion aside of PageShell, AppForm, AppSettings and PageFrame. happy-dom has no container
// queries, so every layout here is the stacked one (the narrow column); side by side is checked by hand.
const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of [
		"../../styles/tokens.css",
		"./page-shell.css",
		"../AppForm/app-form.css",
		"../AppSettings/app-settings.css",
		"../AsideSplit/aside-split.css",
	])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

/** A `ResizeObserver` the test drives: happy-dom has no layout, so it never calls back by itself. */
const observed = new Set<() => void>();
const RealObserver = globalThis.ResizeObserver;
class DrivenObserver {
	#run: () => void;
	constructor(callback: ResizeObserverCallback) {
		this.#run = () => callback([], this as unknown as ResizeObserver);
	}
	observe() {
		observed.add(this.#run);
		queueMicrotask(this.#run);
	}
	unobserve() {}
	disconnect() {
		observed.delete(this.#run);
	}
}
afterEach(() => {
	globalThis.ResizeObserver = RealObserver;
	observed.clear();
});

describe('page aside with asideStacked="sheet" (#2244)', () => {
	const stacked = (props: { titled?: boolean } = {}) => {
		globalThis.ResizeObserver = DrivenObserver as unknown as typeof ResizeObserver;
		return render(Harness, { page: "shell", asideStacked: "sheet", ...props });
	};
	const button = (root: HTMLElement) =>
		root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');

	it("stacked: no aside in the flow, one button, and the sheet holds the content once", async () => {
		const { container } = stacked();
		await until(() => button(container) !== null);
		expect(getComputedStyle(asideOf(container)).display).toBe("none");
		expect(document.body.textContent).not.toContain("Summary");
		expect(button(container)?.textContent?.trim()).toBe("Preview");
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(button(container) as HTMLButtonElement);
		const sheet = byRole(document.body, "dialog", { name: "Preview" });
		expect(sheet.textContent).toContain("Summary");
		expect(document.body.textContent?.split("Summary")).toHaveLength(2);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("beside the content: the aside is there, no button, and an open sheet closes", async () => {
		const { container } = stacked();
		await until(() => button(container) !== null);
		await click(button(container) as HTMLButtonElement);
		asideOf(container).style.display = "flex"; // the container query of a wide page
		for (const run of [...observed]) run();
		await until(() => button(container) === null);
		expect(asideOf(container).textContent).toContain("Summary");
		expect(document.querySelector("dialog[open]")).toBeNull();
	});

	it("shows the button on a page with no title", async () => {
		const { container } = stacked({ titled: false });
		const opener = await until(() => button(container));
		expect(opener.closest(".ca-page-shell__header")).not.toBeNull();
	});

	it("keeps the aside under the content by default", () => {
		globalThis.ResizeObserver = DrivenObserver as unknown as typeof ResizeObserver;
		const { container } = render(Harness, { page: "shell" });
		expect(asideOf(container).textContent).toContain("Summary");
		expect(button(container)).toBeNull();
	});
});

const pages = ["shell", "form", "settings", "frame", "split"] as const;
const asideOf = (root: HTMLElement) => root.querySelector("aside") as HTMLElement;

describe("page aside (#1831)", () => {
	it("PageShell header: spans the page above the content and the aside", async () => {
		const { container } = render(Harness, { page: "shell", header: true });
		const own = container.querySelector("[data-testid='own-header']") as HTMLElement;
		const split = container.querySelector(".ca-page-shell__layout") as HTMLElement;
		expect(split.contains(own)).toBe(false);
		expect(own.compareDocumentPosition(split) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(split.contains(asideOf(container))).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a split inside a page: the content comes first, in one landmark named by asideLabel", async () => {
		const { container } = render(Harness, { page: "split" });
		const aside = asideOf(container);
		expect(aside.getAttribute("aria-label")).toBe("Summary");
		const fields = [...container.querySelectorAll("p")].find(
			(p) => p.textContent === "Fields"
		) as Element;
		expect(fields.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	// #2211, #2228: a box that never scrolls but says it does is where a sticky head sticks, and it scrolls away.
	for (const page of ["form", "settings"] as const) {
		it(`${page} embedded: no scroller between the content and the page`, () => {
			const { container } = render(Harness, { page, embedded: true });
			for (
				let el = container.querySelector("p");
				el && el.id !== "main";
				el = el.parentElement as never
			) {
				const { overflowX, overflowY } = getComputedStyle(el);
				expect([el.className, overflowX || "visible", overflowY || "visible"]).toEqual([
					el.className,
					"visible",
					"visible",
				]);
			}
		});
	}

	for (const page of pages) {
		it(`${page}: a card in a bounded aside keeps its height, the aside scrolls (#2248)`, () => {
			const { container } = render(Harness, { page, stickyOffset: "0" });
			expect(getComputedStyle(asideOf(container).firstElementChild as Element).flexShrink).toBe(
				"0"
			);
		});
		it(`${page}: stacked, the aside waits for the content`, async () => {
			const waiting = render(Harness, { page, contentReady: false });
			expect(getComputedStyle(asideOf(waiting.container)).display).toBe("none");
			expect(await checkA11y(waiting.container)).toHaveNoViolations();
			waiting.unmount();
			const ready = render(Harness, { page, contentReady: true });
			expect(getComputedStyle(asideOf(ready.container)).display).not.toBe("none");
		});
	}
});
