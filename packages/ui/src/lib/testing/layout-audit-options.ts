// The options of `auditLayout` (layout-audit.ts): a type only, so the audit stays one self-contained function.

/** Options of {@link auditLayout}. */
export interface LayoutAuditOptions {
	/** Also check that every control in `main` is at least `--ca-touch-target` square (a phone viewport). */
	mobile?: boolean;
	/** The roots whose text and controls are audited, as a selector list. Default `main, header`; `body` audits the whole page. */
	scope?: string;
	/**
	 * Elements that overlap by design (avatar stacks, badges on an anchor, the scroll arrows of a Kanban board),
	 * skipped by the overlap check, next to every element marked `data-ca-audit-ignore="overlap: <reason>"`. A canvas panel over the nodes of its own canvas is always skipped.
	 */
	intentional?: string;
	/**
	 * Whole-page composition (#1084), off by default: no empty band in the content of `main` scrolled to the
	 * end (over 160px with `mobile`, 240px otherwise), no control left under a fixed bar or the unsafe area at
	 * every scroll position that shows it, and no text or control within 12px of the viewport edge (plus the safe area).
	 * Scrolls the page and puts it back.
	 */
	composition?: boolean;
	/**
	 * The screen type (#1347), checked at the current viewport; run it over `REFERENCE_VIEWPORTS`, short
	 * heights included. `composed` (home, wizard step, login): the page and every scroll region in `main`
	 * fit, nothing crosses the fold. `collection` (list, table, chat): the page fits, only regions inside it
	 * scroll. `reading` (docs, changelog): the page scrolls, but no figure is cut by the fold of the first
	 * screen. `sections` (landing): every `main section` fits one screen. Every type: no figure taller than
	 * the screen.
	 */
	screen?: "composed" | "collection" | "reading" | "sections";
	/**
	 * Height budget of the block before the content (#1044): in each `PageShell`, from its top to its body
	 * (padding, title, description, status, filter chips), at most this share of the viewport height. `true`:
	 * 15%, or 25% with `mobile`.
	 */
	headerBudget?: boolean | number;
	/**
	 * Text or a control cut at the window's side with no way to scroll to it (#1828): past the left edge, or past the
	 * right one when `html` or `body` has `overflow-x: hidden` or `clip`. Off by default.
	 */
	outsideViewport?: boolean;
	/**
	 * A panel (`aside`, `section`, a region, a `*panel*` or `*pane*` class) beside another and narrower than this
	 * many px (`true`: 280), as a detail squeezed by a list on a narrow desktop (#1828). Navigation is left out: a narrow
	 * rail is a choice. Off by default.
	 */
	crushedPanels?: boolean | number;
}
