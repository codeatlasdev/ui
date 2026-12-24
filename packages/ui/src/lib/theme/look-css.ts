// What `look` changes beyond the `--ca-calm` switch the components mix with. Emitted only for a theme that asks.

import { cssBlock } from "../utils/palette-generator.js";
import type { ResolvedTheme } from "./define.js";

/**
 * Outside a part of the page that shows another theme: `data-ca-look="off"` ends the look there, and `"on"` starts it
 * again (a preview of a theme that has it, on a page that turned it off).
 */
const ON = `:where(:not([data-ca-look="off"], [data-ca-look="off"] *), [data-ca-look="on"], [data-ca-look="on"] *)`;
/** Every scheme scope, so the values resolve there; zero specificity, so what a theme or an app sets wins. */
const SCOPES = `:where(:root, [data-preset], [data-theme-scope], [data-ca-tokens])${ON}`;
const LAYERS =
	"@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components, ca.look;";

/** The menu row under the keyboard: the selected fill and a 3:1 edge instead of a solid block in the ring colour. */
/** A page-size `EmptyState` draws its scene in place of the icon (#2826); `calm` existed before and keeps the icon. */
const SCENE = { "--ca-empty-auto-scene": "block", "--ca-empty-auto-icon": "none" };

const CALM = {
	"--ca-calm": "100%",
	"--ca-highlight-bg": "var(--ca-action-selected)",
	"--ca-highlight-fg": "var(--ca-text-primary)",
	"--ca-highlight-danger": "var(--ca-semantic-error)",
	"--ca-highlight-edge": "var(--ca-border-width) solid var(--ca-outline-control)",
};

/** `soft`: told apart by tone, not by lines. One mark for what is selected: ink on that tone. */
const SOFT = {
	...SCENE,
	"--ca-calm": "100%",
	"--ca-soft-tone": "color-mix(in oklab, var(--ca-text-primary) 7%, transparent)",
	"--ca-soft-tone-hover": "color-mix(in oklab, var(--ca-text-primary) 12%, transparent)",
	// A button is read against chips and segments, so its fill is a step deeper than theirs.
	"--ca-soft-fill":
		"light-dark(color-mix(in oklab, var(--ca-text-primary) 11%, transparent), color-mix(in oklab, var(--ca-text-primary) 8%, transparent))",
	"--ca-soft-fill-hover": "color-mix(in oklab, var(--ca-text-primary) 17%, transparent)",
	"--ca-chart-ramp": "brand",
	"--ca-highlight-bg": "var(--ca-text-primary)",
	"--ca-highlight-fg": "var(--ca-surface-base)",
	"--ca-highlight-danger": "var(--ca-surface-base)",
	"--ca-edge-surface": "transparent",
	"--ca-tabs-list-bg": "var(--ca-soft-tone)",
	"--ca-tabs-list-border-color": "transparent",
	"--ca-tabs-active-bg":
		"color-mix(in oklab, var(--ca-brand-fill) var(--ca-tabs-brand, 0%), var(--ca-text-primary))",
	"--ca-tabs-active-fg":
		"color-mix(in oklab, var(--ca-brand-contrast) var(--ca-tabs-brand, 0%), var(--ca-surface-base))",
	"--ca-tabs-active-shadow": "none",
	"--ca-chip-bg": "var(--ca-soft-tone)",
	"--ca-chip-border-color": "transparent",
	"--ca-stat-label-size": "var(--ca-font-size-body2)",
	"--ca-stat-label-weight": "var(--ca-font-weight-medium)",
};

/** One even edge at 3:1 (WCAG 1.4.11), in place of a soft outline over a firm lower edge. */
const SOFT_FIELD = {
	"--ca-field-radius": "var(--ca-radius-lg)",
	"--ca-field-border-color": "var(--ca-edge-boundary)",
	"--ca-field-border-hover": "var(--ca-text-secondary)",
	"--ca-field-shadow": "0 0 transparent",
};

/** A page of an opaque material. `:scope` is there because `@scope` looks for an ancestor below its root, and `<html>` carries it. */
const OPAQUE = `:is(:scope, :scope *):is([data-style="solid"], [data-style="flat"])`;
const QUIET = ":is(.ca-btn, .ca-icon-btn)";
/** A raised control is the lightest thing around it in both schemes: the card's own fill in light, well above it in dark. */
const raised = (light: string, dark: number) =>
	`light-dark(${light}, color-mix(in oklab, var(--ca-text-primary) ${dark}%, var(--ca-surface-raised)))`;
const LIFT =
	"inset 0 1px 0 light-dark(transparent, oklch(1 0 0 / 0.14)), 0 1px 2px oklch(0 0 0 / 0.14), 0 3px 10px -2px oklch(0 0 0 / 0.14)";
const OFF = `${QUIET}:is(:disabled, [aria-disabled="true"]):not(.ca-btn--loading, .ca-icon-btn--loading)`;

/**
 * What no token reaches. The layer comes after the components and before the unlayered CSS of an app. Not in forced
 * colors: the components draw their own edges there. A browser without `@scope` keeps the calm look.
 */
const SOFT_LAYER = `${LAYERS}
@media not (forced-colors: active) {
@layer ca.look {
@scope (:root:not([data-ca-look="off"]), [data-ca-look="on"]) to ([data-ca-look="off"]) {
:is(.ca-btn--outlined, .ca-icon-btn--outlined, .ca-col-toggle__trigger, .ca-dt-toolbar__export, .ca-dt-pagination__btn):not(:disabled) { background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 12%, transparent) var(--ca-btn-secondary-brand, 0%), var(--ca-soft-fill)); border-color: transparent; }
:is(.ca-btn--outlined, .ca-icon-btn--outlined, .ca-col-toggle__trigger, .ca-dt-toolbar__export, .ca-dt-pagination__btn):hover:not(:disabled) { background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 20%, transparent) var(--ca-btn-secondary-brand, 0%), var(--ca-soft-fill-hover)); }
${OPAQUE} ${QUIET}:is(.ca-btn--glass, .ca-icon-btn--glass):not(:disabled) { background: ${raised("var(--ca-surface-raised)", 26)}; border-color: var(--ca-soft-tone); box-shadow: ${LIFT}; }
${OPAQUE} ${QUIET}:is(.ca-btn--glass, .ca-icon-btn--glass):hover:not(:disabled) { background: ${raised("color-mix(in oklab, var(--ca-text-primary) 4%, var(--ca-surface-raised))", 33)}; }
:is(.ca-btn--ghost, .ca-icon-btn--text):hover:not(:disabled) { background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 8%, transparent) var(--ca-btn-secondary-brand, 0%), var(--ca-soft-tone)); }
${OFF}:is(.ca-btn--filled, .ca-btn--destructive, .ca-icon-btn--filled) { background: var(--ca-btn-disabled-bg, var(--ca-action-disabled-bg)); border-color: var(--ca-btn-disabled-border-color, transparent); box-shadow: none; }
${OFF}:is(.ca-btn--glass, .ca-btn--outlined, .ca-icon-btn--glass, .ca-icon-btn--outlined) { background: var(--ca-btn-disabled-bg, color-mix(in oklab, var(--ca-action-disabled-bg) 55%, transparent)); border-color: var(--ca-btn-disabled-border-color, transparent); box-shadow: none; }
${OPAQUE} .ca-surface[data-material="auto"]:is([data-elevation="1"], [data-elevation="2"]):not(:is([data-style="flat"] *)) { --ca-surface-shadow: inset 0 1px 0 light-dark(transparent, oklch(1 0 0 / 0.07)), 0 1px 2px oklch(0 0 0 / 0.07), 0 10px 28px -12px oklch(0 0 0 / 0.22); }
:scope { --ca-sheet-shadow: inset 0 1px 0 light-dark(transparent, oklch(1 0 0 / 0.1)), 0 32px 80px -16px oklch(0 0 0 / 0.45); }
.ca-dt-pagination__btn:disabled { border-color: transparent; }
.ca-dt-toolbar__input, .ca-dt-toolbar__input:not(:placeholder-shown) { border-color: var(--ca-datatable-search-active-border, var(--ca-edge-boundary)); }
[data-ca-field-ring] { --ca-edge-focus: color-mix(in oklab, var(--ca-text-primary) 70%, transparent); }
.ca-date__segment:focus, .ca-date__segment[data-placeholder]:focus { background: var(--ca-soft-fill-hover); color: var(--ca-text-primary); box-shadow: inset 0 calc(var(--ca-border-width-focus) * -1) 0 var(--ca-text-primary); }
.ca-seg { background: var(--ca-soft-tone); border-color: transparent; }
.ca-seg__thumb, .ca-seg[data-stacked] .ca-seg__item[data-state="on"] { background: color-mix(in oklab, var(--ca-brand-fill) var(--ca-seg-brand, 0%), var(--ca-text-primary)); box-shadow: none; }
.ca-seg__item[data-state="on"], .ca-seg__item[data-state="on"]:hover:not([disabled]) { color: color-mix(in oklab, var(--ca-brand-contrast) var(--ca-seg-brand, 0%), var(--ca-surface-base)); }
.ca-toggle-group--outlined { background: var(--ca-soft-tone); border-color: transparent; }
.ca-toggle-group__item[data-state="on"]:not([disabled]) { background: var(--ca-text-primary); color: var(--ca-surface-base); box-shadow: none; }
.ca-chip, .ca-kanban__col { border-color: transparent; }
.ca-alert { background: color-mix(in oklab, var(--al-muted) var(--ca-alert-tint, 100%), var(--ca-surface-raised)); border-color: transparent; color: color-mix(in oklab, var(--al-fg) var(--ca-alert-tint, 100%), var(--ca-text-primary)); }
.ca-alert:not(.ca-alert--banner) { padding: var(--ca-space-4); border-radius: var(--ca-radius-lg); }
.ca-alert__bar { display: none; }
.ca-stat__label { text-transform: none; letter-spacing: normal; }
}
}
}`;

/**
 * The tokens of a look, and their end at `data-ca-look="off"`, which would inherit them from the page. The reset is in the
 * lowest layer: a token the stylesheet declares there keeps that value, any other falls back to the component's own.
 */
function tokens(set: Record<string, string>): string[] {
	const none = Object.fromEntries(Object.keys(set).map((name) => [name, "initial"]));
	return [
		cssBlock(SCOPES, set),
		`${LAYERS}\n@layer ca.reset {\n${cssBlock(':where([data-ca-look="off"])', none)}\n}`,
	];
}

/** The CSS of the theme's `look`, one string per block; nothing without one. */
export function lookCSS(t: Pick<ResolvedTheme, "look" | "controlRadius" | "components">): string[] {
	if (t.look === "calm") return tokens(CALM);
	if (t.look !== "soft") return [];
	const out = tokens(t.components.field?.variant ? SOFT : { ...SOFT, ...SOFT_FIELD });
	// A pill, unless the theme picks another step. Not on the root: a text area and a PIN box read the same token.
	if (t.controlRadius === "md")
		out.push(
			cssBlock(`:where(.ca-btn, .ca-icon-btn, .ca-seg, .ca-toggle-group)${ON}`, {
				"--ca-radius-control": "var(--ca-radius-pill)",
			})
		);
	out.push(SOFT_LAYER);
	return out;
}
