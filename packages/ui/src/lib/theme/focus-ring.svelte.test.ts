import type { Component } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import Accordion from "../components/Accordion/AccordionHarness.test.svelte";
import Shell from "../components/AppShell/AppShellLayoutMatrix.test.svelte";
import DocsNav from "../components/Docs/DocsNavMatrix.test.svelte";
import EditableRow from "../components/EditableRow/EditableRow.test.svelte";
import FilterGroup from "../components/FilterGroup/FilterGroupMatrix.test.svelte";
import Kanban from "../components/Kanban/Kanban.test.svelte";
import Locale from "../components/LocaleSwitcher/LocaleSwitcherBound.test.svelte";
import SiteHeader from "../components/SiteHeader/SiteHeaderHarness.test.svelte";
import Sortable from "../components/SortableList/SortableList.test.svelte";
import Harness from "./FocusRing.test.svelte";

// #1229: component focus rules move to the one focus system in base.css (the ratchet in lint:tokens
// counts what is left). A rule that only restated the base ring goes, and the ring must not move:
// this reads the computed ring of every such element, focused from the keyboard, against a baseline
// captured before the move. Regenerate only for an intended look change:
// VITE_CA_FOCUS_CAPTURE=1 bun run test:browser -- src/lib/theme/focus-ring
const BASELINE = "src/lib/theme/focus-ring.baseline.json";
const capture = import.meta.env.VITE_CA_FOCUS_CAPTURE === "1";

const PROPS = [
	"outlineStyle",
	"outlineWidth",
	"outlineColor",
	"outlineOffset",
	"borderTopLeftRadius",
	"borderBottomRightRadius",
	"boxShadow",
] as const;

interface Part {
	harness: Component;
	props?: Record<string, unknown>;
	/** Width x height; the phone layouts render other controls. */
	viewport?: [number, number];
	targets: Record<string, string>;
}
const own = (part: string) => ({ harness: Harness as unknown as Component, props: { part } });
const PARTS: Record<string, Part> = {
	inline: {
		...own("inline"),
		targets: {
			button: ".ca-btn",
			"icon-button": ".ca-icon-btn",
			"shell-brand": ".ca-shell-brand",
			"link-card": ".ca-link-card",
			"date-trigger": ".ca-date__trigger",
			"date-clear": ".ca-date__clear",
			"cal-nav": ".ca-cal__nav",
			"cal-day": '.ca-cal__day[tabindex="0"]',
			"seg-item": ".ca-seg__item",
			"toggle-item": ".ca-toggle-group__item",
			"audio-scrub": ".ca-audio__scrub",
			"audio-rate": ".ca-audio__rate",
			"surface-interactive": ".ca-surface[data-interactive]",
		},
	},
	dialog: { ...own("dialog"), targets: { "layer-close": ".ca-layer-close" } },
	range: { ...own("range"), targets: { "date-preset": ".ca-date__preset" } },
	month: { ...own("month"), targets: { "month-cell": ".ca-mp__month" } },
	docs: {
		...own("docs"),
		targets: {
			"docs-pager-link": ".ca-docs-pager__link",
			"docs-action-link": ".ca-docs-actions > a",
			"docs-action-button": ".ca-docs-actions > button",
		},
	},
	kanban: {
		harness: Kanban as unknown as Component,
		props: { compact: true, more: true },
		viewport: [390, 800],
		targets: {
			"kanban-move": ".ca-kanban__move",
			"kanban-more": ".ca-kanban__more",
			"kanban-tab": ".ca-kanban__tab",
		},
	},
	shell: {
		harness: Shell as unknown as Component,
		targets: { "nav-item-link": ".ca-nav-item__link", "rail-icon": ".ca-rail__icon" },
	},
	"shell-phone": {
		harness: Shell as unknown as Component,
		viewport: [390, 800],
		targets: { "bottom-nav-btn": ".ca-bottom-nav__btn" },
	},
	sortable: {
		harness: Sortable as unknown as Component,
		targets: { "sortable-grip": ".ca-sortable__grip", "sortable-menu": ".ca-sortable__menu" },
	},
	editable: {
		harness: EditableRow as unknown as Component,
		targets: { "editable-toggle": ".ca-editable-row__toggle" },
	},
	locale: {
		harness: Locale as unknown as Component,
		props: {
			options: [
				{ value: "en", label: "English" },
				{ value: "pt", label: "Português" },
			],
		},
		targets: { locale: ".ca-locale" },
	},
	"docs-nav": {
		harness: DocsNav as unknown as Component,
		targets: { "docs-nav-link": ".ca-docs-nav__link" },
	},
	"site-header": {
		harness: SiteHeader as unknown as Component,
		viewport: [390, 800],
		targets: { "site-header-toggle": ".ca-site-header__toggle" },
	},
	filter: {
		harness: FilterGroup as unknown as Component,
		targets: { "filter-item": ".ca-filter-group__item" },
	},
	accordion: {
		harness: Accordion as unknown as Component,
		targets: { "accordion-trigger": ".ca-accordion-item__trigger" },
	},
};

const html = document.documentElement;
const collected: Record<string, Record<string, string>> = {};

afterEach(async () => {
	html.classList.remove("dark");
	if (capture) await commands.writeFile(BASELINE, `${JSON.stringify(collected, null, "\t")}\n`);
});

/** Focus `el` the way a keyboard user would land on it, so `:focus-visible` matches. */
async function keyboardFocus(el: HTMLElement, name: string) {
	await userEvent.keyboard("{Shift}");
	el.focus({ preventScroll: true });
	expect(el.matches(":focus-visible"), `${name}: not :focus-visible`).toBe(true);
}

for (const [part, spec] of Object.entries(PARTS))
	for (const dark of [false, true])
		describe(`focus ring (#1229): ${part}`, () => {
			it(`${dark ? "dark" : "light"}: every ring equals the baseline`, async () => {
				html.classList.toggle("dark", dark);
				await page.viewport(...(spec.viewport ?? [1280, 800]));
				await render(spec.harness, (spec.props ?? {}) as never);
				await settled();
				const got: Record<string, string> = {};
				for (const [name, sel] of Object.entries(spec.targets)) {
					const el = document.querySelector<HTMLElement>(sel);
					expect(el, `${name}: no element matches ${sel}`).not.toBeNull();
					await keyboardFocus(el as HTMLElement, name);
					const cs = getComputedStyle(el as HTMLElement) as CSSStyleDeclaration &
						Record<string, string>;
					got[name] = PROPS.map((p) => `${p}=${cs[p]}`).join(" ");
				}
				const key = `${part}/${dark ? "dark" : "light"}`;
				if (capture) {
					collected[key] = got;
					return;
				}
				const want = JSON.parse(await commands.readFile(BASELINE))[key];
				expect(want, `no baseline for ${key}`).toBeDefined();
				expect(got).toEqual(want);
			});
		});

describe("focus geometry (#1229)", () => {
	it("--ca-focus-offset moves the element's own ring and does not reach a focusable inside it", async () => {
		const box = document.createElement("div");
		box.innerHTML = `<a href="#x" id="outer" style="--ca-focus-offset: -2px; display: block">Row <button type="button" id="inner">Act</button></a>`;
		document.body.append(box);
		try {
			const outer = document.getElementById("outer") as HTMLElement;
			const inner = document.getElementById("inner") as HTMLElement;
			await keyboardFocus(outer, "outer");
			expect(getComputedStyle(outer).outlineOffset).toBe("-2px");
			await keyboardFocus(inner, "inner");
			expect(getComputedStyle(inner).outlineOffset).toBe("2px");
		} finally {
			box.remove();
		}
	});
});
