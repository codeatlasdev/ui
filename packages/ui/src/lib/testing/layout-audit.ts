import type { LayoutAuditOptions } from "./layout-audit-options.js";
export type { LayoutAuditOptions };
export { REFERENCE_VIEWPORTS } from "./viewports.js";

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
	const intentional = `${
		options.intentional ??
		".ca-avatar-group, .ca-avatar, .ca-pin, [class*='badge'], .ca-kanban__nav"
	}, [data-ca-audit-ignore*="overlap:"]`;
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
	const pads = (s: CSSStyleDeclaration) =>
		[s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map((v) => parseFloat(v) || 0);
	const ownText = (e: Element) =>
		[...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
	// #2130: a link or button that holds elements (a card) and paints no fill, border or shadow shows only its content:
	// the padding it reserves for a control laid over it (a Kanban "Move to" gutter) is empty. Text leaves keep theirs.
	const unpainted = (s: CSSStyleDeclaration) =>
		/^transparent$|^rgba\(.*,\s*0(\.0+)?\)$|\/\s*0(\.0+)?%?\)$/.test(s.backgroundColor) &&
		!/\(|[1-9]/.test(s.backgroundImage + s.borderWidth + s.boxShadow);
	// Per line box: an inline element wrapping over two lines has a bounding rect that spans its neighbours.
	const visibleRects = (e: Element) => {
		const s = getComputedStyle(e);
		const bare = e.matches("a, button") && e.children.length > 0 && !ownText(e) && unpainted(s);
		const [t, ri, b, l] = bare ? pads(s) : [0, 0, 0, 0];
		return (s.display === "inline" ? [...e.getClientRects()] : [e.getBoundingClientRect()])
			.map((r) => new DOMRect(r.left + l, r.top + t, r.width - l - ri, r.height - t - b))
			.map((r) => clipRect(e, r))
			.filter((x): x is Box => x !== null);
	};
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
			ownText(e) &&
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
	// A canvas panel floats over the nodes of its own canvas, which the user pans away (#1867).
	const floats = (p: Element, n: Element) =>
		!n.closest(".ca-canvas__panel") &&
		p.closest(".ca-canvas__panel")?.closest("[data-ca-canvas]") === n.closest("[data-ca-canvas]");
	const hit = (p: Box, q: Box) =>
		Math.min(p.r, q.r) - Math.max(p.l, q.l) > 3 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 3;
	for (let i = 0; i < boxes.length; i++)
		for (let j = i + 1; j < boxes.length; j++) {
			const [a, ra] = boxes[i];
			const [c, rc] = boxes[j];
			if (a.contains(c) || c.contains(a) || floats(a, c) || floats(c, a)) continue;
			if (ra.some((p) => rc.some((q) => hit(p, q)))) out.push(`overlap ${label(a)} × ${label(c)}`);
		}
	const issues = out.slice(0, 10);

	// #1828: cut at the window's side with no way to scroll to it: past the left edge (a page never scrolls there), or
	// past the right one when the root cuts the x axis (`overflow-x: hidden` or `clip` on html or body).
	if (options.outsideViewport) {
		const cut = [de, document.body].some((e) => /hidden|clip/.test(getComputedStyle(e).overflowX));
		for (const [e, rs] of boxes) {
			const left = Math.max(...rs.map((p) => -p.l));
			const past = Math.max(left, cut ? Math.max(...rs.map((p) => p.r - innerWidth)) : 0);
			if (past > 1)
				issues.push(
					`outside the viewport ${label(e)}: ${Math.round(past)}px past the ${past === left ? "left" : "right"} edge`
				);
		}
	}
	if (options.crushedPanels) {
		const min = options.crushedPanels === true ? 280 : options.crushedPanels;
		const PANEL = "aside, section, [role=region], [role=complementary], [class*='pane']";
		for (const e of document.querySelectorAll(within(PANEL, PANEL.replace(/(^|, )/g, "$1main ")))) {
			const r = e.getBoundingClientRect();
			if (!shown(e) || r.width >= min || e.closest("nav")) continue;
			const beside = [...(e.parentElement?.children ?? [])].find((s) => {
				const q = s.getBoundingClientRect();
				const rows = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1;
				return s !== e && rows && shown(s) && (q.left >= r.right - 1 || q.right <= r.left + 1);
			});
			if (beside)
				issues.push(
					`panel crushed ${label(e)}: ${Math.round(r.width)}px wide beside ${label(beside)}, under ${min}px`
				);
		}
	}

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
			.filter((e) => shown(e) && !e.closest("[aria-hidden='true'], .ca-sr-only, .sr-only"))
			.map((e) => [e, hitArea(e)] as const)
			.filter(([, [w, h]]) => Math.min(w, h) < min - 0.5)
			.slice(0, 8)
			.map(
				([e, [w, h]]) =>
					`touch target < ${min}px: ${e.tagName.toLowerCase()}.${e.classList[0] ?? ""} ${Math.round(w)}×${Math.round(h)}`
			);
		issues.push(...small);
	}

	if (options.composition) {
		const main = document.querySelector("main");
		if (main) {
			const probe = document.createElement("div");
			probe.style.cssText =
				"position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
			document.body.append(probe);
			const [, safeR, safeB, safeL] = pads(getComputedStyle(probe));
			probe.remove();
			const startY = window.scrollY;
			const content = [
				...textLeaves.filter((e) => main.contains(e)),
				...main.querySelectorAll(
					"img, svg, canvas, video, iframe, input, select, textarea, button, [role='img'], [role='button'], [data-ca-surface]"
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
						cy > window.innerHeight - safeB ||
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
						(!flushL && b.l < edge + safeL - 0.5) ||
						(!flushR && b.r > window.innerWidth - edge - safeR + 0.5)
					) {
						issues.push(`at the edge ${label(e)}: closer than ${edge}px to the viewport side`);
						break;
					}
				}
			}
		}
	}
	if (options.headerBudget) {
		const budget = options.headerBudget;
		const max = typeof budget === "number" ? budget : options.mobile ? 0.25 : 0.15;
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
