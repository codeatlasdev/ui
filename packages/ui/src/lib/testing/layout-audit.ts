import { VIEWPORT_SETS, VIEWPORTS, type Viewport } from "./viewports.js";

/** Options of {@link auditLayout}. */
export interface LayoutAuditOptions {
	/** Also check that every control in `main` is at least `--ca-touch-target` square (a phone viewport). */
	mobile?: boolean;
	/** The roots whose text and controls are audited, as a selector list. Default `main, header`; `body` audits the whole page. */
	scope?: string;
	/** Elements that overlap by design (avatar stacks, badges on an anchor), skipped by the overlap check. */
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
}

/**
 * The viewports a screen is checked at (#1347): desktop and phone, with the short heights (768, 720, 640)
 * where a composition breaks first. The `composition` set of `./viewports.ts`.
 */
export const REFERENCE_VIEWPORTS: readonly Viewport[] = VIEWPORT_SETS.composition.map(
	(name) => VIEWPORTS[name]
);

/**
 * Layout integrity of the current page, as a list of problems (empty when clean): the page never scrolls
 * sideways; visible text and controls in `main` and `header` never overlap; text is never cut off by its box
 * unless it ends in an ellipsis or sits in a scroll region; with `mobile`, every control in `main` is at least
 * `--ca-touch-target` square. The same audit gates every page of the library's own site.
 *
 * Self-contained on purpose (no outer references, one plain-object argument), so Playwright can ship it into
 * the page: `expect(await page.evaluate(auditLayout, { mobile: true })).toEqual([])`. In Vitest browser mode or
 * any DOM, call it directly.
 */
export function auditLayout(options: LayoutAuditOptions = {}): string[] {
	const intentional =
		options.intentional ?? ".ca-avatar-group, .ca-avatar, .ca-badge, .ca-pin, [class*='badge']";
	const out: string[] = [];
	const de = document.documentElement;
	if (de.scrollWidth > de.clientWidth + 1)
		out.push(`page scrolls sideways by ${de.scrollWidth - de.clientWidth}px`);

	const shown = (e: Element) => {
		const closed = e.closest("details:not([open])");
		if (closed && !e.closest("summary")) return false;
		// Skipped by `content-visibility: auto` (an off-screen row of a long list): never painted, and its box is the
		// `contain-intrinsic-size` placeholder, not the row's (#1863).
		if (e.checkVisibility?.({ contentVisibilityAuto: true }) === false) return false;
		const s = getComputedStyle(e);
		// Visually hidden for assistive tech (1px box): not on screen, so not a layout defect.
		const r = e.getBoundingClientRect();
		if (r.width <= 1 || r.height <= 1) return false;
		return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
	};
	const pinned = (e: Element) => {
		for (let a: Element | null = e; a; a = a.parentElement) {
			const p = getComputedStyle(a).position;
			if (p === "fixed" || p === "sticky") return true;
		}
		return false;
	};
	type Box = { l: number; t: number; r: number; b: number };
	// Rect intersected with every clipping ancestor; null when clipped away.
	const clipRect = (e: Element, r: DOMRect): Box | null => {
		let [l, t, ri, b] = [r.left, r.top, r.right, r.bottom];
		for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
			const s = getComputedStyle(a);
			if (s.clipPath && s.clipPath !== "none") return null;
			if (s.overflowX !== "visible" || s.overflowY !== "visible") {
				const q = a.getBoundingClientRect();
				l = Math.max(l, q.left);
				t = Math.max(t, q.top);
				ri = Math.min(ri, q.right);
				b = Math.min(b, q.bottom);
			}
		}
		return ri - l > 2 && b - t > 2 ? { l, t, r: ri, b } : null;
	};
	// Per line box: an inline element wrapping over two lines has a bounding rect that spans its neighbours.
	const visibleRects = (e: Element) =>
		(getComputedStyle(e).display === "inline"
			? [...e.getClientRects()]
			: [e.getBoundingClientRect()]
		)
			.map((r) => clipRect(e, r))
			.filter((x): x is Box => x !== null);
	const label = (e: Element) =>
		`${e.tagName.toLowerCase()}${e.classList[0] ? `.${e.classList[0]}` : ""}«${(e.textContent ?? "").trim().slice(0, 30)}»`;

	// The roots whose descendants are audited (`scope` is a selector list of roots).
	const within = (parts: string, original: string) =>
		options.scope
			? options.scope
					.split(",")
					.flatMap((r) => parts.split(",").map((p) => `${r.trim()} ${p.trim()}`))
					.join(", ")
			: original;
	const textLeaves = [...document.querySelectorAll(within("*", "main *, header *"))].filter(
		(e) =>
			(e as HTMLElement).offsetWidth > 0 &&
			shown(e) &&
			[...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()) &&
			!e.closest("pre, code, svg, [aria-hidden='true'], .ca-sr-only, .sr-only")
	);
	for (const e of textLeaves) {
		const s = getComputedStyle(e);
		const scrolls = s.overflowX === "auto" || s.overflowX === "scroll";
		if (
			s.overflowX !== "visible" &&
			!scrolls &&
			s.textOverflow !== "ellipsis" &&
			e.scrollWidth > e.clientWidth + 2
		)
			out.push(`clipped ${label(e)}`);
	}

	const boxes = [
		...new Set([
			...textLeaves,
			...document.querySelectorAll(
				within("button, a, input", "main button, main a, main input, header button, header a")
			),
		]),
	]
		.filter((e) => shown(e) && !pinned(e) && !e.closest(intentional))
		.map((e) => [e, visibleRects(e)] as const)
		.filter((x) => x[1].length > 0);
	const hit = (p: Box, q: Box) =>
		Math.min(p.r, q.r) - Math.max(p.l, q.l) > 3 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 3;
	for (let i = 0; i < boxes.length; i++)
		for (let j = i + 1; j < boxes.length; j++) {
			const [a, ra] = boxes[i];
			const [c, rc] = boxes[j];
			if (a.contains(c) || c.contains(a)) continue;
			if (ra.some((p) => rc.some((q) => hit(p, q)))) out.push(`overlap ${label(a)} × ${label(c)}`);
		}
	const issues = out.slice(0, 10);

	if (options.mobile) {
		// Touch targets (WCAG 2.5.5 / HIG): the minimum is the page's own --ca-touch-target.
		const probe = document.createElement("div");
		probe.style.cssText = "position:absolute;visibility:hidden;width:var(--ca-touch-target, 44px)";
		document.body.append(probe);
		const min = probe.getBoundingClientRect().width;
		probe.remove();
		// Effective hit area: the element, its expanded ::after overlay, or (a bare text input) the field box.
		const hitArea = (e: Element): [number, number] => {
			const host = e.matches("input, select") ? (e.closest("[class*='__wrap'], label") ?? e) : e;
			const r = host.getBoundingClientRect();
			const a = getComputedStyle(e, "::after");
			const over = a.content !== "none" && a.position === "absolute";
			return [
				Math.max(r.width, over ? Number.parseFloat(a.width) || 0 : 0),
				Math.max(r.height, over ? Number.parseFloat(a.height) || 0 : 0),
			];
		};
		const small = [
			...document.querySelectorAll(
				"main button, main [role='button'], main input:not([type=hidden]), main select, .ca-cal__day"
			),
		]
			.filter((e) => {
				if (!shown(e) || e.closest("[aria-hidden='true'], .ca-sr-only, .sr-only")) return false;
				const [w, h] = hitArea(e);
				return Math.min(w, h) < min - 0.5;
			})
			.slice(0, 8)
			.map((e) => {
				const [w, h] = hitArea(e);
				return `touch target < ${min}px: ${e.tagName.toLowerCase()}.${e.classList[0] ?? ""} ${Math.round(w)}×${Math.round(h)}`;
			});
		issues.push(...small);
	}

	if (options.composition) {
		const main = document.querySelector("main");
		if (main) {
			const probe = document.createElement("div");
			probe.style.cssText =
				"position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
			document.body.append(probe);
			const ps = getComputedStyle(probe);
			const safe = {
				t: Number.parseFloat(ps.paddingTop) || 0,
				r: Number.parseFloat(ps.paddingRight) || 0,
				b: Number.parseFloat(ps.paddingBottom) || 0,
				l: Number.parseFloat(ps.paddingLeft) || 0,
			};
			probe.remove();
			const startY = window.scrollY;
			const content = [
				...textLeaves.filter((e) => main.contains(e)),
				...main.querySelectorAll(
					"img, svg, canvas, video, iframe, input, select, textarea, button, [role='img'], [role='button']"
				),
			].filter((e) => shown(e) && !pinned(e) && !e.closest("svg *"));

			// 1. Empty bands: the vertical spans no content covers, between the first and last content.
			const limit = options.mobile ? 160 : 240;
			const spans = content
				.map((e) => {
					const r = e.getBoundingClientRect();
					return [r.top + window.scrollY, r.bottom + window.scrollY] as const;
				})
				.sort((a, b) => a[0] - b[0]);
			let reach = spans[0]?.[1] ?? 0;
			for (const [top, bottom] of spans.slice(1)) {
				if (top - reach > limit)
					issues.push(
						`empty band ${Math.round(top - reach)}px at y=${Math.round(reach)} (over ${limit}px)`
					);
				reach = Math.max(reach, bottom);
			}

			// 2. Covered: a control whose centre the hit test never reaches (or that stays in the unsafe area at the
			//    bottom) at any scroll position that shows it. The scroll is walked in half-viewport steps: a control
			//    under a fixed bar at the top of the page and above the viewport at the end is free in between (#1828).
			const controls = [
				...main.querySelectorAll(
					"a[href], button, input:not([type=hidden]), select, textarea, [role='button']"
				),
			].filter((e) => shown(e) && !pinned(e));
			const covered = new Set<Element>();
			const free = new Set<Element>();
			const end = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
			const step = Math.max(1, window.innerHeight / 2);
			for (let y = 0; ; y = Math.min(end, y + step)) {
				window.scrollTo(0, y);
				for (const e of controls) {
					if (free.has(e)) continue;
					const r = e.getBoundingClientRect();
					const cx = r.left + r.width / 2;
					const cy = r.top + r.height / 2;
					if (cy < 0 || cy > window.innerHeight) continue;
					const top = document.elementFromPoint(cx, cy);
					const hidden =
						cy > window.innerHeight - safe.b ||
						(top && top !== e && !e.contains(top) && !top.contains(e));
					if (hidden) covered.add(e);
					else free.add(e);
				}
				if (y >= end) break;
			}
			for (const e of free) covered.delete(e);
			window.scrollTo(0, startY);
			for (const e of [...covered].slice(0, 8))
				issues.push(`covered ${label(e)}: under a fixed bar or the unsafe area`);

			// 3. Edge gutter: text and controls keep 12px (plus the safe area) from the viewport sides.
			const edge = 12;
			// A side that a full-bleed horizontal scroller (a tab strip) cuts is its edge, and the items run under it: they
			// are reached by scrolling, not cut (#1642). An inset strip is not full-bleed: its edge keeps the gutter.
			const stripEdges = (e: Element) => {
				const sides: { l: number[]; r: number[] } = { l: [], r: [] };
				for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
					const ox = getComputedStyle(a).overflowX;
					if ((ox !== "auto" && ox !== "scroll") || a.scrollWidth <= a.clientWidth + 1) continue;
					const l = a.getBoundingClientRect().left + a.clientLeft;
					const r = l + a.clientWidth;
					if (l <= 0.5) sides.l.push(l);
					if (r >= window.innerWidth - 0.5) sides.r.push(r);
				}
				return sides;
			};
			for (const e of [...new Set([...textLeaves.filter((x) => main.contains(x)), ...controls])]) {
				if (!shown(e) || e.closest("svg *")) continue;
				const strips = stripEdges(e);
				for (const b of visibleRects(e)) {
					const flushL = strips.l.some((x) => Math.abs(b.l - x) < 0.5);
					const flushR = strips.r.some((x) => Math.abs(b.r - x) < 0.5);
					if (
						(!flushL && b.l < edge + safe.l - 0.5) ||
						(!flushR && b.r > window.innerWidth - edge - safe.r + 0.5)
					) {
						issues.push(`at the edge ${label(e)}: closer than ${edge}px to the viewport side`);
						break;
					}
				}
			}
		}
	}
	if (options.headerBudget) {
		const max =
			typeof options.headerBudget === "number"
				? options.headerBudget
				: options.mobile
					? 0.25
					: 0.15;
		for (const shell of document.querySelectorAll(".ca-page-shell")) {
			const frame = shell.querySelector(":scope > .ca-page-shell__frame");
			if (!frame || !shown(shell)) continue;
			const block = frame.getBoundingClientRect().top - shell.getBoundingClientRect().top;
			const share = block / window.innerHeight;
			if (share > max + 0.001)
				issues.push(
					`header takes ${Math.round(share * 100)}% of the screen before the content (${Math.round(block)}px, over ${Math.round(max * 100)}%)`
				);
		}
	}
	if (options.screen) {
		const main = document.querySelector("main");
		const vh = window.innerHeight;
		const startY = window.scrollY;
		window.scrollTo(0, 0);
		const pageOver = de.scrollHeight - vh;
		const figures = main
			? [
					...main.querySelectorAll(
						"figure, img, video, canvas, iframe, [role='img'], svg:not(svg svg):not(figure svg)"
					),
				].filter((e) => shown(e) && !e.closest("figure figure, [role='img'] *"))
			: [];
		for (const e of figures)
			if (e.getBoundingClientRect().height > vh + 1)
				issues.push(
					`figure taller than the screen ${label(e)}: ${Math.round(e.getBoundingClientRect().height)}px in ${vh}px`
				);
		const crossing = (els: Element[]) =>
			els.filter((e) => {
				const r = e.getBoundingClientRect();
				return r.top < vh - 1 && r.bottom > vh + 1 && r.height <= vh;
			});
		if (options.screen === "composed" || options.screen === "collection") {
			if (pageOver > 1) issues.push(`screen does not fit: the page scrolls ${pageOver}px`);
			if (options.screen === "composed" && main) {
				for (const e of [main, ...main.querySelectorAll("*")]) {
					const s = getComputedStyle(e);
					if (!/auto|scroll/.test(s.overflowY) || !shown(e)) continue;
					const over = e.scrollHeight - e.clientHeight;
					if (over > 1)
						issues.push(
							`screen does not fit: ${e.tagName.toLowerCase()}${e.classList[0] ? `.${e.classList[0]}` : ""} scrolls ${over}px`
						);
				}
				const leaves = [
					...textLeaves.filter((x) => main.contains(x)),
					...main.querySelectorAll("button, input, select, textarea, a[href]"),
					...figures,
				].filter((x) => shown(x) && !pinned(x));
				for (const e of crossing(leaves).slice(0, 8)) issues.push(`cut at the fold ${label(e)}`);
			}
		}
		if (options.screen === "reading")
			for (const e of crossing(figures).slice(0, 8)) issues.push(`cut at the fold ${label(e)}`);
		if (options.screen === "sections" && main)
			for (const e of main.querySelectorAll("section:not(section section)")) {
				const h = e.getBoundingClientRect().height;
				if (h > vh + 1)
					issues.push(
						`section taller than the screen ${label(e.querySelector("h1, h2, h3") ?? e)}: ${Math.round(h)}px in ${vh}px`
					);
			}
		window.scrollTo(0, startY);
	}
	return issues;
}
