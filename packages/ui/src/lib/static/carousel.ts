// ─── @codeatlasdev/ui/static/carousel ───────────────────────────────────────────────────────────────────
// A carousel of slides: the markup (`carousel()`, zero JavaScript: the first slide shows, the others are
// `hidden`) and the optional script that makes it a WAI-ARIA tabbed carousel (`enhanceCarousel()`). Its own
// entry, so a site without a carousel does not ship the rotation, swipe and tab logic.

import { el, type Rich, rich } from "./html.js";

export interface CarouselOptions {
	/** Extra class on the root. */
	class?: string;
	/** The slide `id` is the `id` of its element: letters, digits, `-` and `_`. `label` is the name of its tab. */
	slides: { id: string; label: string; body: Rich }[];
	/** Accessible name of the carousel. */
	label: string;
	/** Milliseconds between slides. Unset: no automatic rotation. Never rotates under `prefers-reduced-motion`. */
	interval?: number;
	/** Words of the controls `enhanceCarousel()` builds. `slideOf` takes `{n}` and `{total}`. */
	pause?: string;
	play?: string;
	slideOf?: string;
}

/**
 * Without script the first slide is shown and the others are `hidden`. `enhanceCarousel()`
 * makes it a WAI-ARIA carousel with tabs: a Pause/Play button, a tablist, arrow keys and swipe.
 */
export function carousel(o: CarouselOptions): string {
	if (!o.slides.length) return "";
	for (const s of o.slides)
		if (!/^[\w-]+$/.test(s.id)) throw new Error(`carousel: invalid slide id "${s.id}"`);
	const ms = o.interval !== undefined && o.interval > 0 ? Math.round(o.interval) : undefined;
	return el(
		"section",
		o.class ? `ca-mk-carousel ${o.class}` : "ca-mk-carousel",
		{
			"aria-roledescription": "carousel",
			"aria-label": o.label,
			"data-ca-carousel": "",
			"data-interval": ms,
			"data-pause": o.pause ?? "Pause",
			"data-play": o.play ?? "Play",
			"data-slide-of": o.slideOf ?? "Slide {n} of {total}",
		},
		`<div class="ca-mk-carousel__viewport">${o.slides
			.map((s, n) =>
				el(
					"div",
					"ca-mk-carousel__slide",
					{ id: s.id, "data-label": s.label, hidden: n > 0 },
					rich(s.body)
				)
			)
			.join("")}</div>`
	);
}

/**
 * Makes each `carousel()` a WAI-ARIA carousel with tabs: a Pause/Play button (first, when it rotates), a tablist named
 * after the slides with Arrow/Home/End keys, swipe, inactive slides `inert`. It rotates only when `interval` is set and
 * `prefers-reduced-motion` is not `reduce`; hover or focus inside holds it, and an explicit pause is only undone by
 * Play. Returns a function that puts the no-script markup back.
 */
export function enhanceCarousel(root: ParentNode = document): () => void {
	const offs = [...root.querySelectorAll<HTMLElement>("[data-ca-carousel]")].map(wireCarousel);
	return () => {
		for (const off of offs) off();
	};
}

function wireCarousel(c: HTMLElement): () => void {
	const view = c.querySelector<HTMLElement>(".ca-mk-carousel__viewport");
	const panels = [...c.querySelectorAll<HTMLElement>(".ca-mk-carousel__slide")];
	if (!view || !panels.length) return () => {};
	const { pause = "Pause", play = "Play", slideOf = "Slide {n} of {total}" } = c.dataset;
	const ms = Number(c.dataset.interval) || 0;
	let at = 0;
	let stopped = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	let hover = false;
	let focus = false;
	let timer = 0;

	const tabs = panels.map((p, n) => {
		const tab = document.createElement("button");
		tab.type = "button";
		tab.className = "ca-mk-carousel__tab";
		tab.id = `${p.id}-tab`;
		tab.textContent = p.dataset.label ?? String(n + 1);
		tab.setAttribute("role", "tab");
		tab.setAttribute("aria-controls", p.id);
		p.setAttribute("role", "tabpanel");
		p.setAttribute("aria-roledescription", "slide");
		p.setAttribute(
			"aria-label",
			slideOf.replace("{n}", String(n + 1)).replace("{total}", String(panels.length))
		);
		p.setAttribute("aria-labelledby", tab.id);
		return tab;
	});
	const list = document.createElement("div");
	list.className = "ca-mk-carousel__tabs";
	list.setAttribute("role", "tablist");
	list.setAttribute("aria-label", c.getAttribute("aria-label") ?? "");
	list.append(...tabs);
	const bar = document.createElement("div");
	bar.className = "ca-mk-carousel__controls";
	const toggle = ms ? document.createElement("button") : undefined;
	if (toggle) {
		toggle.type = "button";
		toggle.className = "ca-mk-carousel__toggle";
		bar.append(toggle);
	}
	bar.append(list);
	c.prepend(bar);

	const show = (n: number) => {
		at = (n + panels.length) % panels.length;
		panels.forEach((p, i) => {
			p.toggleAttribute("hidden", i !== at);
			p.toggleAttribute("inert", i !== at);
			tabs[i]?.setAttribute("aria-selected", String(i === at));
			tabs[i]?.setAttribute("tabindex", i === at ? "0" : "-1");
		});
	};
	const sync = () => {
		const go = ms > 0 && !stopped && !hover && !focus;
		if (go && !timer) timer = window.setInterval(() => show(at + 1), ms);
		else if (!go) {
			window.clearInterval(timer);
			timer = 0;
		}
		view.setAttribute("aria-live", go ? "off" : "polite");
		toggle?.setAttribute("aria-label", stopped ? play : pause);
		toggle?.setAttribute("data-state", stopped ? "paused" : "playing");
	};
	const hold = (k: "hover" | "focus", on: boolean) => () => {
		if (k === "hover") hover = on;
		else focus = on;
		sync();
	};
	const onEnter = hold("hover", true);
	const onLeave = hold("hover", false);
	const onFocusIn = hold("focus", true);
	const onFocusOut = (e: Event) => {
		if (!c.contains((e as FocusEvent).relatedTarget as Node | null)) hold("focus", false)();
	};
	const onToggle = () => {
		stopped = !stopped;
		if (!stopped) hover = focus = false;
		sync();
	};
	const onTab = (e: Event) => {
		const i = tabs.indexOf((e.target as Element).closest('[role="tab"]') as HTMLButtonElement);
		if (i >= 0) show(i);
	};
	const onKey = (e: KeyboardEvent) => {
		const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: panels.length - 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		show(to);
		tabs[at]?.focus();
	};
	let x0 = Number.NaN;
	const onDown = (e: Event) => {
		x0 = (e as MouseEvent).clientX;
	};
	const onUp = (e: Event) => {
		const dx = (e as MouseEvent).clientX - x0;
		x0 = Number.NaN;
		if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
	};
	const events: [EventTarget, string, (e: never) => void][] = [
		[c, "mouseenter", onEnter],
		[c, "mouseleave", onLeave],
		[c, "focusin", onFocusIn],
		[c, "focusout", onFocusOut],
		[list, "click", onTab],
		[list, "keydown", onKey],
		[view, "pointerdown", onDown],
		[view, "pointerup", onUp],
	];
	if (toggle) events.push([toggle, "click", onToggle]);

	show(0);
	sync();
	for (const [target, type, fn] of events) target.addEventListener(type, fn as EventListener);
	return () => {
		window.clearInterval(timer);
		for (const [target, type, fn] of events) target.removeEventListener(type, fn as EventListener);
		view.removeAttribute("aria-live");
		bar.remove();
		panels.forEach((p, i) => {
			p.toggleAttribute("hidden", i > 0);
			for (const a of ["inert", "role", "aria-roledescription", "aria-label", "aria-labelledby"])
				p.removeAttribute(a);
		});
	};
}
