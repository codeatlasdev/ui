import { canMove, easing, ms } from "./time.js";

// The active marker of a nav (the pip of the rail and of a panel row, the pill or underline of a tab)
// is drawn by its component and swapped in place when the selection changes. `slideMarkers()` watches
// the document and makes that swap travel, FLIP style: it knows where the old marker was and where
// the new one is. It adds no code to the components: the shell and Tabs only expose their markup.
const GHOSTED = ".ca-rail__pip, .ca-nav-item__pip";
const REAL = ".ca-tabs-trigger__marker";
const MARKERS = `${GHOSTED}, ${REAL}`;
/** The nearest list the marker belongs to: markers only travel inside their own. */
const groupOf = (el: Element) => el.closest("[role=tablist], nav");

const last = new WeakMap<Element, DOMRect>();
const gliding = new Map<Element, () => void>();
let railIndex = -1;
let installs = 0;
let stop: (() => void) | undefined;

const railNow = () =>
	Number(document.querySelector(".ca-rail__icon[aria-current]")?.getAttribute("data-ca-i") ?? -1);

/** Remembers where every marker is: the "first" of the next FLIP. */
function snapshot() {
	for (const m of document.querySelectorAll(MARKERS)) {
		const g = groupOf(m);
		if (g && !m.closest("[data-ca-ghost]")) last.set(g, m.getBoundingClientRect());
	}
	railIndex = railNow();
}

/** Fixed positions as the animation target, so no ancestor's `overflow` can clip the trip. */
function ghostGlide(real: HTMLElement, dx: number, dy: number, to: DOMRect, duration: number) {
	const cs = getComputedStyle(real);
	const ghost = document.createElement("span");
	ghost.dataset.caGhost = "marker";
	ghost.setAttribute("aria-hidden", "true");
	Object.assign(ghost.style, {
		position: "fixed",
		left: `${to.left}px`,
		top: `${to.top}px`,
		width: `${to.width}px`,
		height: `${to.height}px`,
		borderRadius: cs.borderRadius,
		background: cs.backgroundColor,
		boxShadow: cs.boxShadow,
		pointerEvents: "none",
		zIndex: "var(--ca-z-tooltip)",
	});
	document.body.append(ghost);
	real.style.visibility = "hidden";
	const anim = ghost.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], {
		duration,
		easing: easing(real, "var(--ca-ease-standard)"),
	});
	const done = () => {
		ghost.remove();
		real.style.visibility = "";
	};
	anim.onfinish = anim.oncancel = done;
	return () => anim.cancel();
}

function glide(real: HTMLElement, from: DOMRect) {
	const to = real.getBoundingClientRect();
	const dx = from.left - to.left;
	const dy = from.top - to.top;
	if (Math.abs(dx) + Math.abs(dy) + Math.abs(from.width - to.width) < 1 || !canMove(real)) return;
	const duration = ms(real, "var(--ca-duration-base)");
	const g = groupOf(real);
	if (g) gliding.get(g)?.();
	let cancel: () => void;
	if (real.matches(REAL)) {
		const anim = real.animate(
			[
				{ translate: `${dx}px ${dy}px`, width: `${from.width}px`, height: `${from.height}px` },
				{ translate: "0px 0px", width: `${to.width}px`, height: `${to.height}px` },
			],
			{ duration, easing: easing(real, "var(--ca-ease-standard)") }
		);
		cancel = () => anim.cancel();
	} else cancel = ghostGlide(real, dx, dy, to, duration);
	if (g) gliding.set(g, cancel);
}

/** The module switched: the old list leaves by 8 px and the new one comes in, both inside 120 ms. */
function swap(nav: HTMLElement, removed: Element[]) {
	const duration = ms(nav, "calc(120ms * var(--ca-motion-scale))");
	if (duration <= 0) return;
	const dir = railNow() >= railIndex ? 1 : -1;
	const ease = easing(nav, "var(--ca-ease-standard)");
	const panel = nav.parentElement as HTMLElement;
	if (removed.length) {
		const cs = getComputedStyle(nav);
		const p = panel.getBoundingClientRect();
		const n = nav.getBoundingClientRect();
		const ghost = document.createElement("div");
		ghost.dataset.caGhost = "panel";
		ghost.setAttribute("aria-hidden", "true");
		ghost.setAttribute("inert", "");
		Object.assign(ghost.style, {
			position: "absolute",
			top: `${n.top - p.top}px`,
			left: `${n.left - p.left}px`,
			width: `${n.width}px`,
			height: `${n.height}px`,
			boxSizing: "border-box",
			padding: cs.padding,
			overflow: "hidden",
			pointerEvents: "none",
			maskImage: cs.maskImage,
		});
		ghost.append(...removed.map((el) => el.cloneNode(true)));
		panel.append(ghost);
		const out = ghost.animate(
			[
				{ opacity: 1, translate: "0px 0px" },
				{ opacity: 0, translate: `0px ${-dir * 8}px` },
			],
			{ duration, easing: ease }
		);
		out.onfinish = out.oncancel = () => ghost.remove();
	}
	nav.animate(
		[
			{ opacity: 0, translate: `0px ${dir * 8}px` },
			{ opacity: 1, translate: "0px 0px" },
		],
		{ duration, easing: ease }
	);
}

function onMutate(records: MutationRecord[]) {
	let swapped: HTMLElement | undefined;
	const removed: Element[] = [];
	const added = new Set<HTMLElement>();
	for (const r of records) {
		const el = r.target as HTMLElement;
		if (r.type === "attributes") {
			if (el.matches(".ca-panel__nav") && r.oldValue !== el.getAttribute("data-ca-module"))
				swapped = el;
			continue;
		}
		for (const n of r.removedNodes)
			if (el.matches(".ca-panel__nav") && n instanceof Element) removed.push(n);
		for (const n of r.addedNodes) {
			if (!(n instanceof HTMLElement) || n.closest("[data-ca-ghost]")) continue;
			if (n.matches(MARKERS)) added.add(n);
			else for (const m of n.querySelectorAll<HTMLElement>(MARKERS)) added.add(m);
		}
	}
	for (const m of added) {
		const g = groupOf(m);
		const from = g && last.get(g);
		// A module switch replaces the whole list: its pip arrives with the content, not by gliding.
		if (from && !swapped?.contains(m)) glide(m, from);
	}
	if (swapped) swap(swapped, removed);
	snapshot();
}

/**
 * Makes the active marker slide: the rail and panel pip, the bottom bar indicator, the pill or
 * underline of `Tabs`, and the panel content when the module changes (old list out, new list in
 * by 8 px, 120 ms, in the direction of the rail). Call once in the root layout; it returns the
 * cleanup. Reduced motion, or a zero `--ca-motion-scale`, leaves every marker jumping as before.
 * @example `onMount(() => slideMarkers())`
 */
export function slideMarkers(): () => void {
	if (installs++ === 0) {
		document.documentElement.setAttribute("data-ca-markers", "");
		const mo = new MutationObserver(onMutate);
		mo.observe(document.documentElement, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-ca-module"],
			attributeOldValue: true,
		});
		// The press or key that is about to change the selection: the markers are still where they were.
		document.addEventListener("pointerdown", snapshot, true);
		document.addEventListener("keydown", snapshot, true);
		snapshot();
		stop = () => {
			mo.disconnect();
			document.removeEventListener("pointerdown", snapshot, true);
			document.removeEventListener("keydown", snapshot, true);
			document.documentElement.removeAttribute("data-ca-markers");
			for (const cancel of gliding.values()) cancel();
			gliding.clear();
		};
	}
	let on = true;
	return () => {
		if (!on) return;
		on = false;
		if (--installs === 0) stop?.();
	};
}
