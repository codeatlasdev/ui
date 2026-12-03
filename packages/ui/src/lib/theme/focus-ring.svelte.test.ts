import type { Component } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import Accordion from "../components/Accordion/AccordionHarness.test.svelte";
import Shell from "../components/AppShell/AppShellLayoutMatrix.test.svelte";
import Carousel from "../components/Carousel/CarouselHarness.test.svelte";
import ChipMatrix from "../components/Chip/ChipMatrix.test.svelte";
import Conversation from "../components/ConversationItem/ConversationItem.test.svelte";
import CopyField from "../components/CopyField/CopyFieldMatrix.test.svelte";
import DocsNav from "../components/Docs/DocsNavMatrix.test.svelte";
import EditableRow from "../components/EditableRow/EditableRow.test.svelte";
import FilterGroup from "../components/FilterGroup/FilterGroupMatrix.test.svelte";
import Kanban from "../components/Kanban/Kanban.test.svelte";
import Locale from "../components/LocaleSwitcher/LocaleSwitcherBound.test.svelte";
import SiteHeader from "../components/SiteHeader/SiteHeaderHarness.test.svelte";
import Sortable from "../components/SortableList/SortableList.test.svelte";
import Swatch from "../components/SwatchGroup/SwatchGroupHarness.test.svelte";
import Tabs from "../components/Tabs/TabsHarness.test.svelte";
import VirtualList from "../components/VirtualList/VirtualList.test.svelte";
import "../components/Popover/floating-layer.css";
import ShellHarness from "../components/AppShell/AppShellHarness.test.svelte";
import ShellMore from "../components/AppShell/AppShellMoreSheet.test.svelte";
import DataTableGroups from "../components/DataTable/DataTableV2.test.svelte";
import FrameHarness from "../components/PageFrame/PageFrameHarness.test.svelte";
import PanelsHarness from "../components/ResizablePanels/ResizablePanelsHarness.test.svelte";
import TableDense from "../components/Table/TableDense.test.svelte";
import Harness from "./FocusRing.test.svelte";
import KanbanRing from "./FocusRingKanban.test.svelte";
import Own from "./FocusRingOwn.test.svelte";

// #1229: component focus rules move to the one focus system in base.css (the ratchet in lint:tokens
// counts what is left). A rule that only restated the base ring goes, and the ring must not move:
// this reads the computed ring of every such element, focused from the keyboard, against a baseline
// captured before the move. Regenerate only for an intended look change:
// VITE_CA_FOCUS_CAPTURE=1 bun run test:browser -- src/lib/theme/focus-ring
const BASELINE = "src/lib/theme/focus-ring.baseline.json";
const capture = import.meta.env.VITE_CA_FOCUS_CAPTURE === "1";

const PROPS = [
	"borderTopColor",
	"outlineStyle",
	"outlineWidth",
	"outlineColor",
	"outlineOffset",
	"borderTopLeftRadius",
	"borderBottomRightRadius",
	"boxShadow",
] as const;

/** A selector for the element that takes focus and draws the ring, or `{ focus, ring }` where a wrapper draws it (`data-ca-ring`). `halo`: a field draws its focus as the border plus a ring-wide halo, not an outline (`data-ca-field-ring`). */
type Target = string | { focus: string; ring: string; halo?: true };
interface Part {
	harness: Component;
	props?: Record<string, unknown>;
	/** Width x height; the phone layouts render other controls. */
	viewport?: [number, number];
	/** Runs after the render, before the targets are looked up (opens a sheet). */
	before?: () => Promise<void>;
	targets: Record<string, Target>;
}
const own = (part: string) => ({ harness: Harness as unknown as Component, props: { part } });
const ownPart = (
	part: string,
	targets: Record<string, Target>,
	viewport?: [number, number]
): Part => ({
	harness: Own as unknown as Component,
	props: { part },
	viewport,
	targets,
});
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
	time: { ...own("time"), targets: { "time-item": ".ca-tp__item" } },
	controls: {
		...own("controls"),
		targets: {
			checkbox: { focus: ".ca-checkbox__input", ring: ".ca-checkbox" },
			switch: { focus: ".ca-switch__input", ring: ".ca-switch" },
			"radio-input": { focus: ".ca-radio-input__native", ring: ".ca-radio-input" },
			"radio-card": { focus: ".ca-radio-card__input", ring: ".ca-radio-card" },
			"chip-group": { focus: ".ca-chip-group__input", ring: ".ca-chip-group__chip" },
			"rating-option": { focus: ".ca-rating__input", ring: ".ca-rating__option" },
			"color-pick": { focus: ".ca-color-field__native", ring: ".ca-color-field__pick" },
		},
	},
	month: { ...own("month"), targets: { "month-cell": ".ca-mp__month" } },
	docs: {
		...own("docs"),
		targets: {
			"docs-pager-link": ".ca-docs-pager__link",
			"docs-action-link": ".ca-docs-actions > a",
			"docs-action-button": ".ca-docs-actions > button",
			"docs-brand": ".ca-docs-brand",
			"docs-section": ".ca-docs-section",
			"docs-search-btn": ".ca-docs-search-btn",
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
	"kanban-board": {
		harness: KanbanRing as unknown as Component,
		props: { part: "board" },
		targets: {
			"kanban-grip": ".ca-kanban__grip",
			"kanban-move": ".ca-kanban__move",
			"kanban-more": ".ca-kanban__more",
			"kanban-body": "a.ca-kanban__body",
			"kanban-count-toggle": ".ca-kanban__count--toggle",
			"kanban-hbtn": ".ca-kanban__hbtn",
			"kanban-fold": ".ca-kanban__fold",
			"kanban-selclear": ".ca-kanban__selclear",
		},
	},
	"kanban-hidden": {
		harness: KanbanRing as unknown as Component,
		props: { part: "hidden" },
		targets: { "kanban-hidden-btn": ".ca-kanban__hidden-btn" },
	},
	"kanban-phone": {
		harness: KanbanRing as unknown as Component,
		props: { part: "phone" },
		viewport: [390, 800],
		targets: {
			"kanban-select": ".ca-kanban__select",
			"kanban-grouphead": ".ca-kanban__grouphead",
			"kanban-stages-more": ".ca-kanban__stages-more",
		},
	},
	"kanban-sheet": {
		harness: KanbanRing as unknown as Component,
		props: { part: "phone" },
		viewport: [390, 800],
		before: async () => {
			(document.querySelector(".ca-kanban__stages-more") as HTMLElement).click();
			await settled();
		},
		targets: { "kanban-pick": ".ca-kanban__pick:not(:disabled)" },
	},
	chip: {
		harness: ChipMatrix as unknown as Component,
		targets: { chip: ".ca-chip--interactive", "chip-delete": ".ca-chip__delete" },
	},
	carousel: {
		harness: Carousel as unknown as Component,
		props: { autoplay: 4000 },
		targets: {
			"carousel-nav": ".ca-carousel__nav:not(:disabled)",
			"carousel-play": ".ca-carousel__play",
			"carousel-dot": ".ca-carousel__dot",
		},
	},
	conversation: {
		harness: Conversation as unknown as Component,
		targets: { conversation: ".ca-conversation" },
	},
	"copy-field": {
		harness: CopyField as unknown as Component,
		targets: { "copy-value": ".ca-cf__value" },
	},
	swatch: {
		harness: Swatch as unknown as Component,
		targets: { swatch: ".ca-swatch:not(:disabled)" },
	},
	tabs: {
		harness: Tabs as unknown as Component,
		targets: { "tabs-trigger": ".ca-tabs-trigger", "tabs-panel": ".ca-tabs-content:not([hidden])" },
	},
	virtual: {
		harness: VirtualList as unknown as Component,
		targets: { "virtual-scroller": ".ca-virtual-list__scroller" },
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
	"own-forms": ownPart("forms", {
		"money-sign": ".ca-money__sign",
		"tf-reveal": ".ca-tf__reveal",
		"slider-thumb": ".ca-slider__thumb",
		"alert-close": ".ca-alert__close",
		"seg-item-sized": ".ca-seg[data-sizing] .ca-seg__item",
		"chip-in-row": ".ca-chip-row .ca-chip",
		"file-upload-zone": ".ca-file-upload__zone",
	}),
	"own-bubble": ownPart("bubble", {
		"bubble-quote": ".ca-bubble__quote--button",
		"bubble-retry": ".ca-bubble__retry",
		"audio-inherit-play": ".ca-audio--inherit .ca-audio__play",
		"audio-inherit-scrub": ".ca-audio--inherit .ca-audio__scrub",
		"audio-inherit-rate": ".ca-audio--inherit .ca-audio__rate",
	}),
	"own-media": ownPart("media", {
		"media-tile": ".ca-media-grid__tile",
		"pstage-handle": ".ca-pstage__handle",
		"color-thumb": ".ca-color-picker__thumb",
	}),
	"own-prose": ownPart("prose", { "table-wrap": ".ca-table-wrap", "code-pre": ".ca-code pre" }),
	"own-docs": ownPart("docs", {
		"codetabs-tab": ".ca-codetabs__tab",
		"codetabs-copy": ".ca-codetabs__copy",
		"toc-link": ".ca-toc:not(.ca-toc--inline) a",
		"toc-summary": ".ca-toc--inline summary",
	}),
	"own-lightbox": ownPart("layers", {
		"lightbox-close": ".ca-lightbox__close",
		"lightbox-nav": ".ca-lightbox__nav",
	}),
	"own-install": ownPart("install", {
		"install-close": ".ca-install__close",
		"page-shell-status": ".ca-page-shell__status",
	}),
	"own-fields": ownPart("fields", {
		"tf-input": { focus: ".ca-tf:not(.ca-tf--addons) input", ring: ".ca-tf__wrap", halo: true },
		"tf-addons": { focus: ".ca-tf__wrap--addons input", ring: ".ca-tf__wrap--addons", halo: true },
		"ta-input": { focus: ".ca-ta textarea", ring: ".ca-ta__wrap", halo: true },
		"nf-input": { focus: ".ca-nf input", ring: ".ca-nf__wrap", halo: true },
		"select-trigger": { focus: ".ca-sel__trigger", ring: ".ca-sel__trigger", halo: true },
		"combobox-trigger": {
			focus: ".ca-combobox__trigger",
			ring: ".ca-combobox__trigger",
			halo: true,
		},
		"date-segment": { focus: ".ca-date [role='spinbutton']", ring: ".ca-date__wrap", halo: true },
		"pin-input": { focus: ".ca-pin input", ring: ".ca-pin__cell", halo: true },
	}),
	"own-fields-error": {
		harness: Own as unknown as Component,
		props: { part: "fields", error: "Required" },
		targets: {
			"tf-input": { focus: ".ca-tf:not(.ca-tf--addons) input", ring: ".ca-tf__wrap", halo: true },
			"ta-input": { focus: ".ca-ta textarea", ring: ".ca-ta__wrap", halo: true },
			"nf-input": { focus: ".ca-nf input", ring: ".ca-nf__wrap", halo: true },
			"select-trigger": { focus: ".ca-sel__trigger", ring: ".ca-sel__trigger", halo: true },
			"combobox-trigger": {
				focus: ".ca-combobox__trigger",
				ring: ".ca-combobox__trigger",
				halo: true,
			},
			"date-segment": { focus: ".ca-date [role='spinbutton']", ring: ".ca-date__wrap", halo: true },
			"pin-input": { focus: ".ca-pin input", ring: ".ca-pin__cell", halo: true },
		},
	},
	"own-frame": {
		harness: FrameHarness as unknown as Component,
		props: { mode: "map", sheet: true },
		viewport: [390, 800],
		targets: { "page-frame-handle": ".ca-page-frame__handle" },
	},
	"own-resizable": {
		harness: PanelsHarness as unknown as Component,
		targets: { "resizable-handle": ".ca-resizable__handle" },
	},
	"own-panel-resize": {
		harness: ShellHarness as unknown as Component,
		props: { resizablePanel: true },
		targets: { "panel-resize": ".ca-panel__resize" },
	},
	"own-table": {
		harness: TableDense as unknown as Component,
		targets: {
			"table-row": "tr.ca-table-row--interactive",
			"table-group-toggle": ".ca-table-group__toggle",
		},
	},
	"own-datatable": {
		harness: DataTableGroups as unknown as Component,
		targets: { "datatable-group-toggle": ".ca-datatable__group-toggle" },
	},
	"own-more-sheet": {
		harness: ShellMore as unknown as Component,
		viewport: [390, 800],
		props: { tabs: ["painel", "clientes"] },
		before: async () => {
			const more = [...document.querySelectorAll<HTMLElement>("button")].find(
				(b) => b.textContent?.trim() === "More"
			);
			more?.click();
			await settled();
		},
		targets: { "more-btn": ".ca-bottom-nav__more-btn" },
	},
	"own-docs-phone": ownPart(
		"docs-bar",
		{
			"docs-pager-bar": ".ca-docs-pager--bar .ca-docs-pager__link",
			"docs-icon": ".ca-docs-icon.ca-docs-search-icon",
		},
		[390, 800]
	),
	"own-search": ownPart("search", { "docs-search-cancel": ".ca-docs-search__cancel" }, [390, 800]),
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
				await spec.before?.();
				const got: Record<string, string> = {};
				const flat: Record<string, string> = {};
				for (const [name, target] of Object.entries(spec.targets)) {
					const { focus, ring, halo } =
						typeof target === "string" ? { focus: target, ring: target, halo: false } : target;
					const el = document.querySelector<HTMLElement>(focus);
					expect(el, `${name}: no element matches ${focus}`).not.toBeNull();
					await keyboardFocus(el as HTMLElement, name);
					await settled();
					const drawn = document.querySelector<HTMLElement>(ring);
					expect(drawn, `${name}: no element matches ${ring}`).not.toBeNull();
					// A field eases its border and halo in: read the end of the transition, not a frame of it.
					await Promise.all(
						(drawn as HTMLElement).getAnimations().map((a) => a.finished.catch(() => undefined))
					);
					const cs = getComputedStyle(drawn as HTMLElement) as CSSStyleDeclaration &
						Record<string, string>;
					got[name] = PROPS.map((p) => `${p}=${cs[p]}`).join(" ");
					// A list or menu item shows keyboard focus as a fill in the ring colour (#1670), not a ring.
					const ringFill = getComputedStyle(html).getPropertyValue("--ca-focus-ring").trim();
					const probe = document.createElement("i");
					probe.style.backgroundColor = ringFill;
					document.body.append(probe);
					const filled = cs.backgroundColor === getComputedStyle(probe).backgroundColor;
					probe.remove();
					flat[name] = halo
						? /0px 0px 0px 2px/.test(cs.boxShadow)
							? "halo"
							: "none"
						: filled
							? "fill"
							: cs.outlineStyle;
				}
				// A control under `all: unset` (or `outline: none`) loses the base ring: it must draw one.
				if (!capture)
					expect(
						Object.keys(flat).filter((n) => flat[n] === "none"),
						"focused from the keyboard, these draw no ring"
					).toEqual([]);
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

describe("focus opt-outs (#1464)", () => {
	const mount = (html: string) => {
		const box = document.createElement("div");
		box.innerHTML = html;
		document.body.append(box);
		return box;
	};

	it("a layer box and the rows of a menu draw no ring; a control inside the layer keeps it", async () => {
		const box = mount(
			`<div class="ca-floating" id="layer" tabindex="-1" role="menu">
				<div role="menuitem" id="row" tabindex="-1">Row</div>
					<button type="button" id="btn">Act</button>
			</div>`
		);
		try {
			for (const id of ["layer", "row"]) {
				await keyboardFocus(document.getElementById(id) as HTMLElement, id);
				expect(getComputedStyle(document.getElementById(id) as HTMLElement).outlineStyle, id).toBe(
					"none"
				);
			}
			await keyboardFocus(document.getElementById("btn") as HTMLElement, "btn");
			expect(getComputedStyle(document.getElementById("btn") as HTMLElement).outlineStyle).toBe(
				"solid"
			);
		} finally {
			box.remove();
		}
	});

	it("a scoped --ca-edge-focus recolours the one ring and --ca-focus-offset moves it", async () => {
		const box = mount(
			`<button type="button" id="b" style="--ca-edge-focus: rgb(1, 2, 3); --ca-focus-offset: 5px">B</button>`
		);
		try {
			const b = document.getElementById("b") as HTMLElement;
			await keyboardFocus(b, "b");
			const cs = getComputedStyle(b);
			expect([cs.outlineColor, cs.outlineOffset]).toEqual(["rgb(1, 2, 3)", "5px"]);
		} finally {
			box.remove();
		}
	});
});
