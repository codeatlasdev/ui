import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { detect } from "../../testing/detectors";
import Harness, { type RecipeState } from "./Screen.recipes.test.svelte";
import type { ScreenKind } from "./Screen.svelte";

// The recipes of #1589: what each kind of screen decides from the width it is given.
const MOST_PANES = {
	record: 3,
	list: 2,
	board: 1,
	dashboard: 3,
	settings: 2,
	form: 2,
	wizard: 2,
	"master-detail": 3,
	focus: 1,
	auth: 2,
} as const satisfies Partial<Record<ScreenKind, 1 | 2 | 3>>;
const KINDS = Object.keys(MOST_PANES) as (keyof typeof MOST_PANES)[];
const STATES: RecipeState[] = ["empty", "short", "full", "error", "loading"];
const PAGE_KINDS = ["record", "list", "dashboard", "settings", "form", "wizard", "focus"] as const;

const wanted = (kind: keyof typeof MOST_PANES, width: number) =>
	Math.min(MOST_PANES[kind], width >= 1600 ? 3 : width >= 840 ? 2 : 1);
const shown = (el: Element) => el.checkVisibility();
const root = (c: Element) => c.querySelector<HTMLElement>("[data-ca-kind]") as HTMLElement;

/** The panes a kind lays out, as the distinct left edges of what is on screen (a feed under the main column is the same pane column). */
const PANES: Record<string, string> = {
	board: ".ca-kanban",
	"master-detail": ".ca-md__master, .ca-md__detail, .ca-md__aside",
	auth: ".ca-auth__panel, .ca-auth__col",
};
function columns(c: Element, kind: string) {
	const found = [...c.querySelectorAll(PANES[kind] ?? "[data-pane]")].filter(shown);
	return new Set(found.map((el) => Math.round(el.getBoundingClientRect().left))).size;
}

const frames = async (n = 3) => {
	for (let i = 0; i < n; i++) {
		const { promise, resolve } = Promise.withResolvers<void>();
		requestAnimationFrame(() => resolve());
		await promise;
	}
};

/** Renders one state; `loading` runs on a fake clock so the skeleton's 1 s delay can pass. */
async function renderState(
	kind: ScreenKind,
	state: RecipeState,
	extra: Record<string, unknown> = {}
) {
	if (state === "loading") vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
	const screen = await render(Harness, { kind, state, ...extra });
	if (state === "loading") {
		vi.advanceTimersByTime(1000);
		// axe and `settled` wait on timers: the skeleton is shown, the clock is real again.
		vi.useRealTimers();
	}
	await frames();
	await settled();
	// `announce()`'s live region is 1px at -1px and the `gutter` detector reads it as text on the edge: the page's, not the screen's.
	document.querySelector("[data-ca-announcer]")?.remove();
	return screen;
}

afterEach(async () => {
	vi.useRealTimers();
	document.documentElement.classList.remove("dark");
	await page.viewport(1280, 720);
});

// devWarn prints once per key for the page's lifetime: this case runs first.
describe("Recipes: states", () => {
	it("the retry of the error state is not a second primary action", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await renderState("record", "error");
		await expect.element(page.getByRole("button", { name: "Try again" })).toBeVisible();
		await frames();
		expect(
			warn.mock.calls.map((c) => String(c[0])).filter((m) => /primary actions/.test(m))
		).toEqual([]);
		warn.mockRestore();
	});
});

describe("Recipes: panes by width", () => {
	for (const kind of KINDS)
		it(`${kind}: 1/2/3 panes by width, at most ${MOST_PANES[kind]}`, async () => {
			const seen: Record<number, [string | null, number]> = {};
			for (const w of [360, 839, 840, 1280, 1599, 1600, 1920]) {
				// A page-wide kind answers the viewport; every other kind answers the width of the frame it is in.
				await page.viewport(kind === "auth" ? w : 1920, 1000);
				const screen = await render(Harness, {
					kind,
					width: kind === "auth" ? "100%" : `${w}px`,
					selected: kind === "master-detail" ? "r1" : null,
				});
				await frames();
				await settled();
				seen[w] = [
					root(screen.container).getAttribute("data-ca-panes"),
					columns(screen.container, kind),
				];
				screen.unmount();
			}
			const expected = Object.fromEntries(
				[360, 839, 840, 1280, 1599, 1600, 1920].map((w) => [
					w,
					[String(wanted(kind, w)), wanted(kind, w)],
				])
			);
			expect(seen).toEqual(expected);
		});
});

describe("Recipes: scroll owner", () => {
	for (const kind of KINDS)
		it(`${kind}: one scroll owner`, async () => {
			await page.viewport(390, 700);
			const screen = await renderState(kind, "full");
			const owner = root(screen.container).getAttribute("data-ca-scroll");
			expect(owner).toBe(kind === "board" || kind === "master-detail" ? "panes" : "page");
			if (owner === "panes") {
				// The panes scroll inside a screen that fits the window: the document itself never grows.
				expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight + 1);
			}
			const scrollers = [...screen.container.querySelectorAll<HTMLElement>("*")].filter((el) => {
				const o = getComputedStyle(el).overflowY;
				return (o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight + 1;
			});
			// A page kind has at most the page itself; a pane kind has the panes and nothing else.
			if (owner === "page")
				expect(scrollers.filter((el) => !el.classList.contains("ca-page-shell"))).toEqual([]);
			screen.unmount();
		});

	// #1760: in a frame of fixed height that is a flex column (a docs demo, a panel), the page's grid sized the body to
	// its content (`align-items: start`), so a board that grows into the room (flex 1 1 0) was 0px tall.
	it("board: the panes take the height a fixed flex frame gives them", async () => {
		await page.viewport(390, 844);
		const screen = await renderState("board", "full");
		const frame = screen.container.querySelector<HTMLElement>("[data-testid=frame]");
		frame?.setAttribute("style", "width:100%;display:flex;flex-direction:column;block-size:34rem");
		await frames();
		const board = screen.container.querySelector(".ca-kanban") as HTMLElement;
		expect(board.getBoundingClientRect().height).toBeGreaterThan(200);
		screen.unmount();
	});
});

describe("Recipes: actions by width", () => {
	for (const kind of [...PAGE_KINDS, "board", "master-detail"] as const)
		it(`${kind}: same actions at 360, 768, 1280`, async () => {
			const ids: Record<number, string[]> = {};
			for (const w of [360, 768, 1280]) {
				await page.viewport(w, 800);
				const seen: import("./Screen.svelte").ScreenDecision[][] = [];
				const screen = await render(Harness, { kind, seen });
				await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0));
				ids[w] = (seen.at(-1) ?? []).map((d) => d.action).sort();
				screen.unmount();
			}
			expect(ids[360]?.length).toBeGreaterThan(0);
			expect(ids[768]).toEqual(ids[360]);
			expect(ids[1280]).toEqual(ids[360]);
		});

	// #1749: the server's markup (before the overflow is measured) holds every action in the header, the primary too
	// (`responsive` reads as desktop on the server). In a narrow frame the row ran past its START edge, where the page's
	// clip cut the first action. Before measuring, nothing leaves the frame, and the header is as tall as it will be
	// once measured: a wrap was tried and moved the page 44px at hydration.
	it("record: before the overflow is measured, the header actions stay inside a 277px frame, at the same height", async () => {
		await page.viewport(375, 760);
		const screen = await renderState("record", "full", { width: "277px" });
		const row = screen.container.querySelector(".ca-screen__actions") as HTMLElement;
		const primary = screen.container.querySelector("[data-ca-primary]") as HTMLElement;
		const header = row.closest(".ca-page-shell__header") as HTMLElement;
		const measured = header.getBoundingClientRect().height;
		// What the server sends: no measurement, nothing moved, the primary still in the row.
		row.removeAttribute("data-ca-measured");
		for (const el of row.querySelectorAll("[data-overflowed]"))
			el.removeAttribute("data-overflowed");
		if (!row.contains(primary)) row.append(primary.cloneNode(true));
		const frame = (
			screen.container.querySelector("[data-testid=frame]") as HTMLElement
		).getBoundingClientRect();
		const outside = [...row.children]
			.map((el) => ({ el, r: el.getBoundingClientRect() }))
			.filter(({ r }) => r.width > 0 && (r.left < frame.left - 0.5 || r.right > frame.right + 0.5))
			.map(
				({ el, r }) =>
					`${el.textContent?.trim() || el.className} ${Math.round(r.left)}..${Math.round(r.right)}`
			);
		expect(outside).toEqual([]);
		expect(header.getBoundingClientRect().height).toBeCloseTo(measured, 0);
		screen.unmount();
	});
});

describe("Recipes: mobile order", () => {
	const ORDER = {
		record: ["main", "aside", "feed"],
		list: ["main", "aside"],
		dashboard: ["main", "aside", "feed"],
		settings: ["main", "aside"],
		form: ["main", "aside"],
		wizard: ["steps", "main"],
		focus: ["main"],
	} as const;
	for (const kind of PAGE_KINDS)
		it(`${kind}: ${ORDER[kind].join(", ")}`, async () => {
			await page.viewport(360, 780);
			const screen = await renderState(kind, "full");
			const panes = [...screen.container.querySelectorAll<HTMLElement>("[data-pane]")].filter(
				shown
			);
			panes.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
			expect(panes.map((p) => p.dataset.pane)).toEqual([...ORDER[kind]]);
			screen.unmount();
		});
});

describe("Recipes: detectors", () => {
	for (const scheme of ["light", "dark"] as const)
		for (const [w, h] of [
			[360, 780],
			[390, 844],
			[768, 1024],
			[1280, 720],
		] as const)
			for (const kind of KINDS)
				it(`${kind} ${w} ${scheme}: no error, 5 states`, async () => {
					document.documentElement.classList.toggle("dark", scheme === "dark");
					await page.viewport(w, h);
					const found: Record<string, string[]> = {};
					for (const state of STATES) {
						const screen = await renderState(kind, state);
						// Each state is the Boundary's own, not a blank region.
						const states = [...screen.container.querySelectorAll(".ca-boundary")].map((b) =>
							b.getAttribute("data-state")
						);
						expect(states, `${state}: Boundary states`).toEqual([
							state === "short" || state === "full" ? "ready" : state,
						]);
						found[state] = (await detect(window))
							.filter((f) => f.severity === "error")
							.map((f) => `${f.detector}: ${f.message}`);
						screen.unmount();
						vi.useRealTimers();
					}
					expect(found).toEqual({ empty: [], short: [], full: [], error: [], loading: [] });
				});
});

describe("Recipes: a11y", () => {
	for (const [scheme, w, h] of [
		["light", 390, 844],
		["dark", 1280, 720],
	] as const)
		for (const kind of KINDS)
			for (const state of STATES)
				it(`${kind} ${w} ${scheme} ${state}: axe`, async () => {
					document.documentElement.classList.toggle("dark", scheme === "dark");
					await page.viewport(w, h);
					await renderState(kind, state);
					expect(await checkA11y(document.body)).toHaveNoViolations();
				});
});
