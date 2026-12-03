// ─── Optional script for the static blocks ────────────────────────────────────────────────────────────────
// The blocks work without any of this. Each function takes a root (default `document`) and returns the
// function that undoes it. Plain DOM, no framework: import it in a page `<script>`.

const MENU = "[data-ca-nav]";
// The `md` step written out: a call to mediaUp costs this bundle its size budget. tests/breakpoints-css.test.ts
// holds it equal to mediaUp("md").
const DESKTOP = "(min-width: 900px)";

/**
 * What a `siteHeader()` cannot do without script:
 * - Escape closes the open dropdown and returns focus to its trigger (on a phone: closes the menu and focuses its button);
 * - a click or tap outside closes them;
 * - the menu is open on desktop and closed on a phone, re-synced when the window crosses the breakpoint (a browser
 *   without `::details-content` needs it; the others already show the nav);
 */
export function enhanceSiteNav(root: ParentNode = document): () => void {
	const menus = [...root.querySelectorAll<HTMLDetailsElement>(MENU)];
	const mq = window.matchMedia(DESKTOP);
	const sync = () => {
		for (const m of menus) m.open = mq.matches;
	};
	const groups = (m: HTMLDetailsElement) => [
		...m.querySelectorAll<HTMLDetailsElement>("details.ca-mk-nav__group"),
	];
	const closeGroups = (m: HTMLDetailsElement, except?: Node | null) => {
		for (const g of groups(m)) if (g !== except && !g.contains(except ?? null)) g.open = false;
	};

	const onKey = (e: KeyboardEvent) => {
		if (e.key !== "Escape") return;
		for (const m of menus) {
			const open = groups(m).find((g) => g.open);
			if (open) {
				open.open = false;
				open.querySelector<HTMLElement>("summary")?.focus();
				return;
			}
			if (!mq.matches && m.open) {
				m.open = false;
				m.querySelector<HTMLElement>("summary")?.focus();
				return;
			}
		}
	};
	const onPointer = (e: Event) => {
		const target = e.target as Node;
		for (const m of menus) {
			closeGroups(m, target);
			if (!mq.matches && m.open && !m.contains(target)) m.open = false;
		}
	};

	sync();
	mq.addEventListener("change", sync);
	document.addEventListener("keydown", onKey);
	document.addEventListener("pointerdown", onPointer);
	return () => {
		mq.removeEventListener("change", sync);
		document.removeEventListener("keydown", onKey);
		document.removeEventListener("pointerdown", onPointer);
	};
}

/** Puts the player in place of the poster when a `videoFacade()` is activated (the link is the fallback). */
export function enhanceVideoFacades(root: ParentNode = document): () => void {
	const onClick = (e: Event) => {
		const link = (e.target as Element).closest<HTMLAnchorElement>(".ca-mk-video__link");
		const box = link?.closest<HTMLElement>("[data-ca-video]");
		if (!link || !box || !root.contains(box)) return;
		const src = box.dataset.embed;
		if (!src) return;
		e.preventDefault();
		const frame = document.createElement("iframe");
		frame.className = "ca-mk-video__frame";
		frame.src = src;
		frame.title = box.dataset.title ?? "";
		frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
		frame.allowFullscreen = true;
		link.replaceWith(frame);
		frame.focus();
	};
	root.addEventListener("click", onClick);
	return () => root.removeEventListener("click", onClick);
}
