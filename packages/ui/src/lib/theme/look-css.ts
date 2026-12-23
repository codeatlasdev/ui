// What `look` changes beyond the `--ca-calm` switch the components mix with. Emitted only for a theme that asks.

import { cssBlock } from "../utils/palette-generator.js";
import type { ResolvedTheme } from "./define.js";

/** Every scheme scope, so the values resolve there; zero specificity, so what a theme or an app sets wins. */
const SCOPES = ":where(:root, [data-preset], [data-theme-scope], [data-ca-tokens])";

/** The menu row under the keyboard: the selected fill and a 3:1 edge instead of a solid block in the ring colour. */
const CALM = {
	"--ca-highlight-bg": "var(--ca-action-selected)",
	"--ca-highlight-fg": "var(--ca-text-primary)",
	"--ca-highlight-danger": "var(--ca-semantic-error)",
	"--ca-highlight-edge": "var(--ca-border-width) solid var(--ca-outline-control)",
};

/** `soft`: told apart by tone, not by lines. One mark for what is selected: ink on that tone. */
const SOFT = {
	"--ca-soft-tone": "color-mix(in oklab, var(--ca-text-primary) 7%, transparent)",
	"--ca-soft-tone-hover": "color-mix(in oklab, var(--ca-text-primary) 12%, transparent)",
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

/**
 * What no token reaches. The layer comes after the components and before the unlayered CSS of an app. Not in forced
 * colors: the components draw their own edges there. It stops at `data-ca-look="off"`, for a part of a page that shows
 * another theme (a preview); a browser without `@scope` keeps the calm look.
 */
const SOFT_LAYER = `@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components, ca.look;
@media not (forced-colors: active) {
@layer ca.look {
@scope (:root) to ([data-ca-look="off"]) {
:is(.ca-btn--outlined, .ca-icon-btn--outlined):not(:disabled) { background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 12%, transparent) var(--ca-btn-secondary-brand, 0%), var(--ca-soft-tone)); border-color: transparent; }
:is(.ca-btn--outlined, .ca-icon-btn--outlined):hover:not(:disabled) { background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 20%, transparent) var(--ca-btn-secondary-brand, 0%), var(--ca-soft-tone-hover)); }
${OPAQUE} ${QUIET}:is(.ca-btn--glass, .ca-icon-btn--glass):not(:disabled) { background: var(--ca-surface-raised); border-color: transparent; box-shadow: none; }
${OPAQUE} ${QUIET}:is(.ca-btn--glass, .ca-icon-btn--glass):hover:not(:disabled) { background: var(--ca-soft-tone-hover); }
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

/** The CSS of the theme's `look`, one string per block; nothing without one. */
export function lookCSS(t: Pick<ResolvedTheme, "look" | "controlRadius" | "components">): string[] {
	if (t.look === "calm") return [cssBlock(SCOPES, CALM)];
	if (t.look !== "soft") return [];
	const out = [cssBlock(SCOPES, t.components.field?.variant ? SOFT : { ...SOFT, ...SOFT_FIELD })];
	// A pill, unless the theme picks another step. Not on the root: a text area and a PIN box read the same token.
	if (t.controlRadius === "md")
		out.push(
			cssBlock(":where(.ca-btn, .ca-icon-btn, .ca-seg, .ca-toggle-group)", {
				"--ca-radius-control": "var(--ca-radius-pill)",
			})
		);
	out.push(SOFT_LAYER);
	return out;
}
