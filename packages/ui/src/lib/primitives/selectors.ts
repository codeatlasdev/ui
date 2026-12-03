// ─── DOM selectors shared by components: one list per meaning ────────────────────────────────

/** What Tab can reach (before the `tabIndex` and visibility checks): the base of `focusables`, a focus trap and spatial navigation. */
export const FOCUSABLE = [
	"a[href]",
	"area[href]",
	"button:not([disabled])",
	"input:not([disabled]):not([type=hidden])",
	"select:not([disabled])",
	"textarea:not([disabled])",
	"summary",
	"audio[controls]",
	"video[controls]",
	'[contenteditable]:not([contenteditable="false"])',
	"[tabindex]",
].join(",");

/**
 * A control inside a clickable row, card or title bar: it owns the click, so the container's own
 * action does not run. `data-no-row-click` marks any other element; `data-row-ignore` is the older
 * name of the same mark (`TableRow`), still read.
 */
export const ROW_CONTROL = [
	"a[href]",
	"button",
	"input",
	"select",
	"textarea",
	"summary",
	"label",
	'[role="button"]',
	'[role="checkbox"]',
	'[role="menuitem"]',
	'[role="switch"]',
	'[role="link"]',
	'[contenteditable=""]',
	'[contenteditable="true"]',
	"[data-no-row-click]",
	"[data-row-ignore]",
].join(",");

/** The fields an editor focuses first when it opens: enabled text-entry controls, in DOM order. */
export const FORM_FIELD = [
	"input:not([type=hidden]):not(:disabled)",
	"textarea:not(:disabled)",
	"select:not(:disabled)",
	"[role=combobox]",
	'[contenteditable="true"]',
].join(",");
