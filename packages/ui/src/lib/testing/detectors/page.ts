/**
 * Detectors of standards and of the components (#1580, #1581): `@codeatlasdev/ui/testing/detectors/page`.
 * Thirteen checks that run on a rendered page, after the eighteen of `@codeatlasdev/ui/testing/detectors`.
 * Same contract: findings are `{ detector, rule, severity, message, selector, rect }` and
 * `explain()` of `@codeatlasdev/ui/rules` adds the registry's check, why and fix.
 *
 * ```ts
 * import { detectPage } from "@codeatlasdev/ui/testing/detectors/page";
 * expect(await detectPage(page, { parts })).toEqual([]); // parts: dist/parts.json, for `part-override`
 * ```
 *
 * What the target must be:
 *
 * | Detector | Needs |
 * |---|---|
 * | `target-size`, `modal-stack`, `button-hierarchy`, `line-length`, `off-scale`, `focus-obscured`, `text-spacing`, `text-zoom`, `reimplemented-component`, `contract`, `part-override` | A Playwright `Page` or the `Window` this code runs in (a plain document) |
 * | `reflow` | A Playwright `Page` (`setViewportSize`): it resizes the viewport to 320 px and back |
 * | `reduced-motion` | A Playwright `Page` (`emulateMedia`): it emulates `prefers-reduced-motion: reduce` and back |
 *
 * By default `detectPage` runs every detector the target can drive; `only` names the ones to run and a
 * name the target cannot drive throws. `text-spacing` and `text-zoom` change styles of the page (a probe
 * stylesheet, the root font size) and put them back; `focus-obscured` moves focus and scrolls, and puts both back.
 *
 * `owner` says where the defect lives: `library` is a `ca-*` element with no override of the app (no app rule
 * outside the library's `ca.*` layers matches it, no inline style); `app` is app markup or a `ca-*` element the
 * app restyled. `source` (`file`, `line`, `column` from 1) is read from the element's `__svelte_meta`, which
 * Svelte 5 sets on every element of a dev build (`compilerOptions.dev`): a production build has none, and the
 * selector is the locator. For a `ca-*` element the source is where the app wrote the component, not the
 * library's template.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import { auditLayout } from "../layout-audit.js";

/** Every detector of this subpath, in the order {@link detectPage} runs them. */
export const PAGE_DETECTORS = [
	// #1580: standards
	"target-size",
	"reflow",
	"text-spacing",
	"text-zoom",
	"focus-obscured",
	"reduced-motion",
	"modal-stack",
	"button-hierarchy",
	"line-length",
	"off-scale",
	// #1581: components
	"reimplemented-component",
	"contract",
	"part-override",
] as const;

/** The name of a detector of {@link PAGE_DETECTORS}. */
export type PageDetectorName = (typeof PAGE_DETECTORS)[number];

/** Thresholds. Every one can be overridden through `detectPage(page, { … })`. */
export const PAGE_DEFAULTS = {
	/** `target-size`: the smallest side of a pointer target, in CSS px (WCAG 2.5.8). */
	targetMinPx: 24,
	/** `target-size`: the smallest side, under a coarse pointer, from which no warning is given (HIG 44 pt). */
	targetCoarsePx: 44,
	/** `reflow`: the viewport width, in CSS px, the page must fit (WCAG 1.4.10). */
	reflowWidth: 320,
	/** `text-zoom`: the factor the root font size is multiplied by. */
	zoom: 2,
	/** `focus-obscured`: how many stops of the Tab order are visited at most. */
	focusMax: 40,
	/** `modal-stack`: the share of its anchor a popover may cover. */
	popoverCoverShare: 0.25,
	/** `button-hierarchy`: the most prominent buttons a region may have. */
	prominentMax: 2,
	/** `line-length`: warn under this many characters per line... */
	lineMin: 45,
	/** ...warn over this many... */
	lineMax: 75,
	/** ...and fail over this many (WCAG 1.4.8). */
	lineError: 80,
	/** `off-scale`: the px (and ratio times 100) a value may differ from a step of the scale. */
	scaleTolerance: 0.5,
};

/** The thresholds of {@link PAGE_DEFAULTS}. */
export type PageThresholds = typeof PAGE_DEFAULTS;

/** The slice of `dist/parts.json` `part-override` reads. */
export interface PartsData {
	components: {
		name: string;
		parts: { name: string; stable: boolean }[];
		variables?: string[];
		data?: { name: string; values: string[] }[];
	}[];
}

/** Options of {@link detectPage}. */
export type PageDetectOptions = Partial<PageThresholds> & {
	/** Run only these detectors (names of {@link PAGE_DETECTORS}); an unknown name, or one the target cannot drive, throws. */
	only?: readonly string[];
	/** `target-size`: judge as a coarse pointer (`true`) or a fine one (`false`); default `matchMedia("(pointer: coarse)")`. */
	coarse?: boolean;
	/** `part-override`: the library's `dist/parts.json`. Without it the detector does not run. */
	parts?: PartsData;
};

/** What the detectors that resize the viewport or emulate a media feature need of a Playwright `Page`, besides {@link PlaywrightPageLike}. */
export interface PageLike extends PlaywrightPageLike {
	setViewportSize?: (size: { width: number; height: number }) => Promise<void>;
	emulateMedia?: (options: { reducedMotion?: "reduce" | "no-preference" | null }) => Promise<void>;
}

/** What `part-override` needs of {@link PartsData}, shaped for the page: the stable names, and for the others the component and its hooks. */
interface PartsIndex {
	stable: string[];
	internal: Record<string, { component: string; hooks: string[] }>;
}

function indexParts(parts: PartsData): PartsIndex {
	const stable = new Set<string>();
	const internal: PartsIndex["internal"] = {};
	for (const c of parts.components) {
		const hooks = [...(c.variables ?? []), ...(c.data ?? []).map((d) => d.name)];
		for (const p of c.parts) {
			if (p.stable) stable.add(p.name);
			else internal[p.name] ??= { component: c.name, hooks };
		}
	}
	return { stable: [...stable], internal };
}

/** A phase of {@link inPage}: what it reads or changes. */
type Phase =
	| "static"
	| "reflow"
	| "motion"
	| "focus-all"
	| "focus-reset"
	| "focus-step"
	| "focus-clean"
	| "cut-mark"
	| "cut-new:text-spacing"
	| "cut-new:text-zoom"
	| "spacing-on"
	| "spacing-off"
	| "zoom-on"
	| "zoom-off";

interface Args {
	only: readonly string[] | null;
	o: PageThresholds;
	coarse: boolean | null;
	parts: PartsIndex | null;
}

/**
 * Every in-page check. One function so a Playwright `page.evaluate` ships it whole: it may not use anything
 * from outside. A phase reads the page, or changes it and the next phase puts it back.
 */
function inPage([phase, { only, o, coarse, parts }]: [Phase, Args]): {
	findings: Finding[];
	more?: boolean;
} {
	const want = (name: PageDetectorName) => !only || only.includes(name);
	const out: Finding[] = [];
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const de = document.documentElement;
	const sx = window.scrollX;
	const sy = window.scrollY;
	type El = Element;

	const sel = (el: El): string => {
		if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1)
			return `#${CSS.escape(el.id)}`;
		const parts: string[] = [];
		for (
			let n: El | null = el;
			n && n.nodeType === 1 && n !== document.documentElement && parts.length < 4;
			n = n.parentElement
		) {
			const t = n.getAttribute("data-testid");
			if (t) {
				parts.unshift(`[data-testid="${t}"]`);
				break;
			}
			let i = 1;
			for (let s = n.previousElementSibling; s; s = s.previousElementSibling)
				if (s.tagName === n.tagName) i++;
			parts.unshift(`${n.tagName.toLowerCase()}:nth-of-type(${i})`);
		}
		return parts.join(" > ");
	};
	const box = (el: El): DOMRectInit => {
		const r = el.getBoundingClientRect();
		return { x: r.left + sx, y: r.top + sy, width: r.width, height: r.height };
	};
	const visible = (el: El): boolean => {
		const cs = getComputedStyle(el);
		if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse")
			return false;
		if (parseFloat(cs.opacity) === 0) return false;
		if (el.closest("[hidden],[aria-hidden='true'],[inert]")) return false;
		const r = el.getBoundingClientRect();
		// A 1x1 box that is clipped is visually hidden on purpose (`ca-sr-only`, the live region of `announce()`).
		if (
			r.width <= 1 &&
			r.height <= 1 &&
			(cs.clipPath !== "none" || cs.clip !== "auto" || cs.overflow !== "visible")
		)
			return false;
		return r.width > 0 && r.height > 0;
	};
	const ownText = (el: El): string => {
		let t = "";
		for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
		return t.replace(/\s+/g, " ").trim();
	};
	const text = (el: El): string =>
		((el as HTMLElement).innerText || el.textContent || "").replace(/\s+/g, " ").trim();
	const px = (v: string) => parseFloat(v) || 0;
	const num = (n: number) => Math.round(n);
	const short = (el: El) => {
		const t = text(el) || el.getAttribute("aria-label") || "";
		return `<${el.tagName.toLowerCase()}>${t ? ` "${t.slice(0, 30)}"` : ""}`;
	};

	// ── who owns an element, and where it is written ──────────────────────────────────────────────
	// The library's own markup carries a `ca-*` class or a `data-ca-*` attribute on the element itself.
	const isLib = (el: El): boolean =>
		[...el.classList].some((c) => c.startsWith("ca-")) ||
		[...el.attributes].some((a) => a.name.startsWith("data-ca-"));
	// Every style rule of the page, and whether it is the library's (a `ca.*` layer) or the app's.
	let rulesSeen: { rule: CSSStyleRule; lib: boolean }[] | null = null;
	const allRules = () => {
		if (rulesSeen) return rulesSeen;
		const found: { rule: CSSStyleRule; lib: boolean }[] = [];
		const walk = (list: CSSRuleList, inLib: boolean) => {
			for (const r of list) {
				if (r instanceof CSSLayerBlockRule) walk(r.cssRules, inLib || /^ca(\.|$)/.test(r.name));
				else if (r instanceof CSSStyleRule) found.push({ rule: r, lib: inLib });
				else if (r instanceof CSSMediaRule) {
					if (matchMedia(r.media.mediaText).matches) walk(r.cssRules, inLib);
				} else if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules, inLib);
			}
		};
		for (const sheet of document.styleSheets) {
			try {
				walk(sheet.cssRules, false);
			} catch {
				// a sheet of another origin cannot be read
			}
		}
		rulesSeen = found;
		return found;
	};
	// The rules of the app: every style rule outside the library's `ca.*` layers.
	const appRules = (): CSSStyleRule[] => allRules().flatMap((x) => (x.lib ? [] : [x.rule]));
	// A rule of the app that names something (a class, an id, an attribute): `* {}` and `body {}` restyle nothing in particular.
	const targeted = (r: CSSStyleRule) => /[.#[]/.test(r.selectorText);
	const overridden = (el: El): boolean => {
		const inline = (el as HTMLElement).style;
		if (inline) for (const p of inline) if (!p.startsWith("--")) return true;
		return appRules().some((r) => {
			try {
				return targeted(r) && el.matches(r.selectorText);
			} catch {
				return false;
			}
		});
	};
	// Whether the value of `props` on `el` comes from the app: the nearest node (the element, then, for an
	// inherited property, its ancestors) that a rule or a style attribute sets directly decides, and it is the
	// app's unless every rule that sets it there is the library's (the leading of `h1` in `ca.base`).
	const setByApp = (el: El, props: string[], inherited: boolean): boolean => {
		for (let n: El | null = el; n && n !== de; n = inherited ? n.parentElement : null) {
			const inline = (n as HTMLElement).style;
			if (inline && props.some((p) => inline.getPropertyValue(p))) return true;
			let own = false;
			for (const { rule, lib } of allRules()) {
				if (!props.some((p) => rule.style.getPropertyValue(p))) continue;
				try {
					if (!n.matches(rule.selectorText)) continue;
				} catch {
					continue; // a selector this engine cannot match
				}
				if (!lib) return true;
				own = true;
			}
			if (own) return false;
		}
		return false;
	};
	const owner = (el: El | null): "app" | "library" | "unknown" =>
		!el ? "unknown" : isLib(el) && !overridden(el) ? "library" : "app";
	// `__svelte_meta` (Svelte 5, dev builds): the element's own place, or for a `ca-*` element the place the
	// app wrote the component that rendered it (the nearest call of that component in the dev stack).
	type Meta = {
		loc?: { file: string; line: number; column: number };
		parent?: Stack | null;
	};
	type Stack = {
		type: string;
		file: string;
		line: number;
		column: number;
		componentTag?: string;
		parent?: Stack | null;
	};
	const source = (el: El): Finding["source"] => {
		const m = (el as unknown as { __svelte_meta?: Meta }).__svelte_meta;
		if (!m?.loc) return undefined;
		let at: { file: string; line: number; column: number } = m.loc;
		if (isLib(el)) {
			const own = m.loc.file
				.split("/")
				.pop()
				?.replace(/\.svelte$/, "");
			let first: Stack | undefined;
			let hit: Stack | undefined;
			for (let p = m.parent; p && !hit; p = p.parent) {
				if (p.type !== "component") continue;
				first ??= p;
				if (p.componentTag === own) hit = p;
			}
			const call = hit ?? first;
			if (call) at = call;
		}
		return { file: at.file, line: at.line, column: at.column + 1 };
	};
	const add = (
		detector: PageDetectorName,
		rule: string,
		severity: "error" | "warn",
		message: string,
		el: El | null,
		extra: { rect?: DOMRectInit; owner?: "app" | "library" | "unknown" } = {}
	) => {
		const src = el ? source(el) : undefined;
		out.push({
			detector,
			rule,
			severity,
			message,
			...(extra.rect || el ? { rect: extra.rect ?? box(el as El) } : {}),
			...(el ? { selector: sel(el) } : {}),
			...(src ? { source: src } : {}),
			owner: extra.owner ?? owner(el),
		});
	};

	const all = [...document.body.querySelectorAll("*")].filter(
		(el) => !/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|HEAD)$/.test(el.tagName)
	);
	const vis = all.filter(visible);

	// What reads as cut: the content of a clipping box is larger than the box, or an ellipsis hides some of it.
	const cut = (el: El): string => {
		if (!text(el) || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return "";
		const cs = getComputedStyle(el);
		const hide = (v: string) => v === "hidden" || v === "clip";
		if (
			hide(cs.overflowY) &&
			el.scrollHeight > el.clientHeight + 1 &&
			!/^\d/.test(cs.webkitLineClamp)
		)
			return `${el.scrollHeight}px of content in a box ${el.clientHeight}px tall`;
		if (hide(cs.overflowX) && el.scrollWidth > el.clientWidth + 1)
			return `${el.scrollWidth}px of content in a box ${el.clientWidth}px wide`;
		return "";
	};
	const cutters = () => all.filter((el) => visible(el) && cut(el));

	if (phase === "spacing-on") {
		// WCAG 1.4.12: line height 1.5, paragraph spacing 2, letter spacing 0.12, word spacing 0.16, all in em.
		const s = document.createElement("style");
		s.setAttribute("data-ca-probe", "");
		s.textContent =
			"*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important}p{margin-block-end:2em !important}";
		document.head.append(s);
		return { findings: out };
	}
	if (phase === "spacing-off") {
		for (const s of document.querySelectorAll("style[data-ca-probe]")) s.remove();
		return { findings: out };
	}
	if (phase === "zoom-on") {
		de.dataset.caZoomPrev = `${de.style.getPropertyValue("font-size")}|${de.style.getPropertyPriority("font-size")}`;
		de.style.setProperty(
			"font-size",
			`${px(getComputedStyle(de).fontSize) * o.zoom}px`,
			"important"
		);
		return { findings: out };
	}
	if (phase === "zoom-off") {
		const [v, prio] = (de.dataset.caZoomPrev ?? "|").split("|");
		if (v) de.style.setProperty("font-size", v, prio);
		else de.style.removeProperty("font-size");
		delete de.dataset.caZoomPrev;
		return { findings: out };
	}
	if (phase === "cut-mark") {
		for (const el of cutters()) el.setAttribute("data-ca-cut", "");
		return { findings: out };
	}
	if (phase === "cut-new:text-spacing" || phase === "cut-new:text-zoom") {
		const rule = phase.slice(8);
		const detector = rule as PageDetectorName;
		for (const el of cutters())
			if (!el.hasAttribute("data-ca-cut"))
				add(
					detector,
					rule,
					"error",
					`${short(el)} is cut: ${cut(el)} (${rule === "text-zoom" ? `root font size x${o.zoom}` : "text spacing of WCAG 1.4.12"})`,
					el
				);
		for (const el of document.querySelectorAll("[data-ca-cut]")) el.removeAttribute("data-ca-cut");
		return { findings: out };
	}

	// ── reflow ───────────────────────────────────────────────────────────────────────────────────
	// The viewport is already resized. The page must not scroll sideways: the elements past the right edge
	// that no clipping ancestor holds are what pushes it.
	if (phase === "reflow") {
		const reach = de.scrollWidth - de.clientWidth;
		if (reach > 1) {
			const clipped = (el: El) => {
				for (let a = el.parentElement; a && a !== document.body; a = a.parentElement)
					if (getComputedStyle(a).overflowX !== "visible") return true;
				return false;
			};
			const culprits = vis.filter(
				(el) =>
					el.getBoundingClientRect().right > de.clientWidth + 1 &&
					getComputedStyle(el).position !== "fixed" &&
					!clipped(el)
			);
			// The widest first: its ancestors reach as far, and name the cause less well.
			culprits.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);
			const named = culprits
				.slice(0, 3)
				.map((el) => `${sel(el)} reaches x=${num(el.getBoundingClientRect().right)}`)
				.join("; ");
			add(
				"reflow",
				"reflow-320",
				"error",
				`at ${vw}px wide the page scrolls sideways by ${num(reach)}px${named ? `: ${named}` : ""}`,
				culprits[0] ?? null,
				culprits[0] ? {} : { rect: { x: 0, y: 0, width: de.scrollWidth, height: vh } }
			);
			out[out.length - 1].viewport = { width: vw, height: vh };
		}
		return { findings: out };
	}

	// ── reduced-motion ───────────────────────────────────────────────────────────────────────────
	// `prefers-reduced-motion: reduce` is emulated already: no running animation or transition may move, scale, rotate or blur.
	if (phase === "motion") {
		const MOVES = [
			"transform",
			"translate",
			"rotate",
			"scale",
			"filter",
			"offsetPath",
			"offsetDistance",
		];
		const seen = new Set<string>();
		for (const a of document.getAnimations()) {
			if (a.playState !== "running") continue;
			const effect = a.effect as KeyframeEffect | null;
			const el = effect?.target as El | null | undefined;
			if (!el || !visible(el)) continue;
			const props =
				"transitionProperty" in a
					? [
							(a as CSSTransition).transitionProperty.replace(/-(\w)/g, (_, c: string) =>
								c.toUpperCase()
							),
						]
					: (effect?.getKeyframes() ?? [])
							.flatMap((k) => Object.keys(k))
							.filter((k) => !["offset", "easing", "composite", "computedOffset"].includes(k));
			const moving = [...new Set(props.filter((p) => MOVES.includes(p)))];
			const key = `${sel(el)}|${moving.join()}`;
			if (!moving.length || seen.has(key)) continue;
			seen.add(key);
			const name =
				"animationName" in a ? `animation ${(a as CSSAnimation).animationName}` : "a transition";
			add(
				"reduced-motion",
				"reduced-motion-opacity-only",
				"error",
				`${short(el)} runs ${name} of ${moving.join(", ")} while prefers-reduced-motion is reduce (only opacity may animate)`,
				el
			);
		}
		return { findings: out };
	}

	// ── focus-obscured ───────────────────────────────────────────────────────────────────────────
	// WCAG 2.4.11: the element that has focus is not entirely hidden by author content that is fixed or
	// sticky. A grid of points over its rect (inside the viewport) is hit-tested: it is covered when at every
	// point a fixed or sticky layer is on top of it.
	const FOCUSABLE =
		"a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex],[contenteditable=true]";
	const layer = (el: El): El | null => {
		for (let a: El | null = el; a && a !== document.body; a = a.parentElement) {
			const p = getComputedStyle(a).position;
			if (p === "fixed" || p === "sticky") return a;
		}
		return null;
	};
	const obscured = (el: El): El | null => {
		const r = el.getBoundingClientRect();
		let l = Math.max(r.left, 0);
		const t = Math.max(r.top, 0);
		let rr = Math.min(r.right, vw);
		const b = Math.min(r.bottom, vh);
		// What a horizontal scroller (a tab strip) cuts of the element is not on screen: the points are inside its box (#1642).
		for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
			const ox = getComputedStyle(p).overflowX;
			if ((ox !== "auto" && ox !== "scroll") || p.scrollWidth <= p.clientWidth + 1) continue;
			const pl = p.getBoundingClientRect().left + p.clientLeft;
			l = Math.max(l, pl);
			rr = Math.min(rr, pl + p.clientWidth);
		}
		if (rr - l < 1 || b - t < 1) return null; // off screen: not hidden by a layer
		let covering: El | null = null;
		const N = 5;
		for (let i = 0; i < N; i++)
			for (let j = 0; j < N; j++) {
				const x = l + ((rr - l) * (i + 0.5)) / N;
				const y = t + ((b - t) * (j + 0.5)) / N;
				let hit: El | null = null;
				for (const top of document.elementsFromPoint(x, y)) {
					if (top === el || el.contains(top)) return null; // the element itself shows here
					if (top.contains(el)) continue; // an ancestor paints under it
					const lay = layer(top);
					if (lay) {
						hit = lay;
						break;
					}
				}
				if (!hit) return null;
				covering ??= hit;
			}
		return covering;
	};
	const checkFocus = (el: El) => {
		const lay = obscured(el);
		if (lay)
			add(
				"focus-obscured",
				"focus-obscured",
				"error",
				`${short(el)} is entirely covered by ${sel(lay)} (${getComputedStyle(lay).position}) while it has focus`,
				el
			);
	};
	if (phase === "focus-all") {
		const prev = document.activeElement as HTMLElement | null;
		window.scrollTo(0, 0);
		const stops = [...document.querySelectorAll(FOCUSABLE)]
			.filter(
				(el) =>
					(el as HTMLElement).tabIndex >= 0 && visible(el) && !(el as HTMLButtonElement).disabled
			)
			.slice(0, o.focusMax);
		for (const el of stops) {
			(el as HTMLElement).focus();
			checkFocus(el);
		}
		(document.activeElement as HTMLElement | null)?.blur();
		prev?.focus?.({ preventScroll: true });
		window.scrollTo(sx, sy);
		return { findings: out };
	}
	if (phase === "focus-reset") {
		window.scrollTo(0, 0);
		(document.activeElement as HTMLElement | null)?.blur();
		return { findings: out };
	}
	if (phase === "focus-step") {
		const a = document.activeElement;
		if (!a || a === document.body || a === de || a.hasAttribute("data-ca-seen"))
			return { findings: out, more: false };
		a.setAttribute("data-ca-seen", "");
		checkFocus(a);
		return { findings: out, more: true };
	}
	if (phase === "focus-clean") {
		for (const el of document.querySelectorAll("[data-ca-seen]"))
			el.removeAttribute("data-ca-seen");
		(document.activeElement as HTMLElement | null)?.blur();
		return { findings: out };
	}

	// From here on the static phase: every check that only reads.
	const interactive =
		"a[href],button,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[role=switch],input,select,textarea,summary,label";

	// ── target-size ──────────────────────────────────────────────────────────────────────────────
	// WCAG 2.5.8, as the Understanding document states it. A target is undersized when no 24 by 24 square
	// fits in it; it still passes when a circle of 24 px diameter centred on it meets no other target and no
	// circle of another undersized target. Exempt: a link inside a sentence, an input the browser draws at its
	// own size. A control with a label is measured with its label (the label activates it), a text input with the field box around it; the expanded
	// `::after` hit area of a library control counts. Under a coarse pointer a target under 44 px is a warning.
	if (want("target-size")) {
		const TARGET =
			"button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=option],[role=slider],[role=spinbutton],[role=combobox]";
		const isCoarse = coarse ?? matchMedia("(pointer: coarse)").matches;
		type T = { el: El; l: number; t: number; r: number; b: number };
		const targets: T[] = [];
		for (const el of document.body.querySelectorAll(TARGET)) {
			if (!visible(el) || (el as HTMLButtonElement).disabled) continue;
			const cs = getComputedStyle(el);
			const parent = el.parentElement;
			if (cs.display === "inline" && parent && ownText(parent) !== "") continue; // in a sentence
			const input = el as HTMLInputElement;
			if (
				/^(checkbox|radio)$/.test(input.type ?? "") &&
				cs.appearance !== "none" &&
				px(cs.width) === 13 &&
				px(cs.height) === 13 &&
				!input.labels?.length
			)
				continue; // drawn by the browser at its own size
			const rects = [el.getBoundingClientRect()];
			for (const lab of input.labels ?? [])
				if (visible(lab)) rects.push(lab.getBoundingClientRect());
			// A text field's box (`data-ca-field-ring`) hands a tap to the input inside it: that box is the target.
			const box = el.closest("input:not([type=checkbox],[type=radio]),textarea")
				? el.closest("[data-ca-field-ring]")
				: null;
			if (box && box !== el) rects.push(box.getBoundingClientRect());
			const after = getComputedStyle(el, "::after");
			let l = Math.min(...rects.map((x) => x.left));
			let t = Math.min(...rects.map((x) => x.top));
			let r = Math.max(...rects.map((x) => x.right));
			let b = Math.max(...rects.map((x) => x.bottom));
			if (after.content !== "none" && after.position === "absolute") {
				const aw = px(after.width);
				const ah = px(after.height);
				const cx = (l + r) / 2;
				const cy = (t + b) / 2;
				l = Math.min(l, cx - aw / 2);
				r = Math.max(r, cx + aw / 2);
				t = Math.min(t, cy - ah / 2);
				b = Math.max(b, cy + ah / 2);
			}
			targets.push({ el, l, t, r, b });
		}
		const under = targets.filter(
			(x) => x.r - x.l < o.targetMinPx - 0.01 || x.b - x.t < o.targetMinPx - 0.01
		);
		const R = o.targetMinPx / 2;
		const meets = (u: T, v: T): boolean => {
			if (u.el.contains(v.el) || v.el.contains(u.el)) return false; // nested controls are another defect
			const cx = (u.l + u.r) / 2;
			const cy = (u.t + u.b) / 2;
			// The circle meets the other target's box...
			const dx = Math.max(v.l - cx, 0, cx - v.r);
			const dy = Math.max(v.t - cy, 0, cy - v.b);
			if (Math.hypot(dx, dy) < R - 0.01) return true;
			// ...or the circle of another undersized target.
			return (
				under.includes(v) && Math.hypot(cx - (v.l + v.r) / 2, cy - (v.t + v.b) / 2) < 2 * R - 0.01
			);
		};
		for (const u of targets) {
			const w = u.r - u.l;
			const h = u.b - u.t;
			if (under.includes(u)) {
				const hitWith = targets.find((v) => v !== u && meets(u, v));
				if (hitWith) {
					add(
						"target-size",
						"target-size",
						"error",
						`${short(u.el)} is ${num(w)}x${num(h)}px (at least ${o.targetMinPx}x${o.targetMinPx}) and the ${o.targetMinPx}px circle on it meets ${short(hitWith.el)}`,
						u.el
					);
					continue;
				}
			}
			if (isCoarse && Math.min(w, h) < o.targetCoarsePx - 0.01)
				add(
					"target-size",
					"target-size-coarse",
					"warn",
					`${short(u.el)} is ${num(w)}x${num(h)}px under a coarse pointer (at least ${o.targetCoarsePx}x${o.targetCoarsePx})`,
					u.el
				);
		}
	}

	// ── modal-stack ──────────────────────────────────────────────────────────────────────────────
	// At most one modal (a dialog opened as modal, or `aria-modal`) plus one alert dialog, and at most one open
	// popover (`[popover]:popover-open`, or a non-modal `role=dialog` that is not a `<dialog>`). A popover whose
	// anchor (`popovertarget` or `aria-controls`) it covers by `popoverCoverShare` or more hides what opened it.
	if (want("modal-stack")) {
		const shown = (s: string) => [...document.querySelectorAll(s)].filter(visible);
		const alerts = shown("[role=alertdialog]");
		const modals = shown("dialog:modal,[aria-modal='true']").filter(
			(el) => el.getAttribute("role") !== "alertdialog"
		);
		const names = (list: El[]) => list.map(sel).join(", ");
		if (modals.length > 1)
			add(
				"modal-stack",
				"modal-stack",
				"error",
				`${modals.length} modals are open at once (${names(modals)}); at most 1`,
				modals[1]
			);
		if (alerts.length > 1)
			add(
				"modal-stack",
				"modal-stack",
				"error",
				`${alerts.length} alerts are open at once (${names(alerts)}); at most 1`,
				alerts[1]
			);
		const popovers = shown(
			"[popover]:popover-open,[role=dialog]:not(dialog):not([aria-modal='true'])"
		);
		if (popovers.length > 1)
			add(
				"modal-stack",
				"modal-stack-popover",
				"error",
				`${popovers.length} popovers are open at once (${names(popovers)}); at most 1`,
				popovers[1]
			);
		for (const p of popovers) {
			if (!p.id) continue;
			const anchor = document.querySelector(
				`[popovertarget="${CSS.escape(p.id)}"],[aria-controls="${CSS.escape(p.id)}"]`
			);
			if (!anchor || !visible(anchor)) continue;
			const a = anchor.getBoundingClientRect();
			const c = p.getBoundingClientRect();
			const w = Math.min(a.right, c.right) - Math.max(a.left, c.left);
			const h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
			const share = w > 0 && h > 0 ? (w * h) / (a.width * a.height) : 0;
			if (share >= o.popoverCoverShare)
				add(
					"modal-stack",
					"modal-stack-popover",
					"error",
					`${sel(p)} covers ${num(share * 100)}% of ${sel(anchor)}, the control that opened it`,
					p
				);
		}
	}

	// ── button-hierarchy ─────────────────────────────────────────────────────────────────────────
	// A prominent button says so: `data-variant|kind|intent|emphasis|priority` or a class token `primary`,
	// `cta`, `filled`, `solid`, `contained`, `destructive`, `danger` (`ca-btn--filled`), or it is a submit button with
	// none of those. Per region (nearest dialog, form, section, article, aside, main) at most `prominentMax`.
	// The primary is never destructive by its label (Delete, Remove, Discard, Excluir...). In a dialog the
	// default button is trailing (last in a row, on top in a stack) and Cancel leading, and Cancel is not the default.
	if (want("button-hierarchy")) {
		const BUTTON = "button,[role=button],a.ca-btn,input[type=submit],input[type=button]";
		const ATTRS = ["data-variant", "data-kind", "data-intent", "data-emphasis", "data-priority"];
		const LOUD = /(^|[-_])(primary|cta|filled|solid|contained|destructive|danger)($|[-_])/i;
		const DESTRUCTIVE_CLASS = /(^|[-_])(destructive|danger)($|[-_])/i;
		const DELETE =
			/^\s*(delete|remove|discard|erase|destroy|excluir|apagar|remover|descartar|deletar)\b/i;
		const CANCEL = /^\s*(cancel|cancelar|close|fechar|not now|dismiss|no thanks)\s*$/i;
		const label = (el: El) =>
			text(el) || el.getAttribute("aria-label") || (el as HTMLInputElement).value || "";
		const tokens = (el: El) => [...el.classList, ...ATTRS.map((a) => el.getAttribute(a) ?? "")];
		const marked = (el: El) => tokens(el).some((t) => LOUD.test(t));
		const quiet = (el: El) =>
			tokens(el).some((t) =>
				/^(secondary|outlined|ghost|text|tonal|link|neutral)$|--(outlined|ghost|text|glass)$/i.test(
					t
				)
			);
		const prominent = (el: El) =>
			marked(el) ||
			(el.matches("button[type=submit],input[type=submit]") &&
				!quiet(el) &&
				!ATTRS.some((a) => el.hasAttribute(a)));
		const REGION =
			"dialog,[role=dialog],[role=alertdialog],form,section,article,aside,main,[role=region]";
		const buttons = [...document.body.querySelectorAll(BUTTON)].filter(
			(el) =>
				visible(el) &&
				!(el as HTMLButtonElement).disabled &&
				el.getAttribute("aria-disabled") !== "true"
		);
		const regions = new Map<El, El[]>();
		for (const el of buttons) {
			if (!prominent(el)) continue;
			const g = el.parentElement?.closest(REGION) ?? document.body;
			regions.set(g, [...(regions.get(g) ?? []), el]);
		}
		for (const [g, els] of regions)
			if (els.length > o.prominentMax)
				add(
					"button-hierarchy",
					"button-hierarchy",
					"warn",
					`${els.length} prominent buttons in ${sel(g)} (${els.map((e) => `"${label(e).slice(0, 20)}"`).join(", ")}); at most ${o.prominentMax}`,
					els[o.prominentMax]
				);
		for (const el of buttons) {
			const destructiveVariant = tokens(el).some((t) => DESTRUCTIVE_CLASS.test(t));
			if (DELETE.test(label(el)) && prominent(el) && !destructiveVariant)
				add(
					"button-hierarchy",
					"button-hierarchy-destructive",
					"error",
					`"${label(el).slice(0, 30)}" deletes but is a primary button; the destructive action is not the primary one`,
					el
				);
		}
		for (const dlg of document.querySelectorAll("dialog,[role=dialog],[role=alertdialog]")) {
			if (!visible(dlg)) continue;
			const inDialog = buttons.filter((b) => dlg.contains(b));
			const cancel = inDialog.find((b) => CANCEL.test(label(b)));
			const main = inDialog.find((b) => b !== cancel && prominent(b));
			if (cancel && !main && prominent(cancel)) {
				add(
					"button-hierarchy",
					"button-hierarchy-order",
					"warn",
					`"${label(cancel).slice(0, 20)}" is the prominent button of ${sel(dlg)}; Cancel is never the default`,
					cancel
				);
				continue;
			}
			if (!cancel || !main) continue;
			const c = cancel.getBoundingClientRect();
			const m = main.getBoundingClientRect();
			const sameRow =
				Math.min(c.bottom, m.bottom) - Math.max(c.top, m.top) > Math.min(c.height, m.height) / 2;
			const rtl = getComputedStyle(dlg).direction === "rtl";
			const leading = sameRow ? (rtl ? m.left > c.left : m.left < c.left) : m.top > c.top;
			if (leading)
				add(
					"button-hierarchy",
					"button-hierarchy-order",
					"warn",
					`"${label(main).slice(0, 20)}" (the default) is ${sameRow ? "leading" : "below"} "${label(cancel).slice(0, 20)}" in ${sel(dlg)}; the default is ${sameRow ? "trailing" : "on top"}`,
					main
				);
		}
	}

	// ── line-length ──────────────────────────────────────────────────────────────────────────────
	// Body text (`p`, `li`, `dd`, `blockquote`, `figcaption` outside navigation, controls, tables and code) of
	// two lines or more. The characters of each RENDERED line are counted by walking the text one character
	// at a time with a Range and starting a line when the box drops by more than half a line. Error over
	// `lineError` on any line; warning when the typical line (the median, the last one left out) is over
	// `lineMax`, or, for three lines or more, under `lineMin`, unless the column is the screen's own width.
	if (want("line-length")) {
		const BLOCK = "p,li,dd,blockquote,figcaption";
		const SKIP =
			"nav,[role=navigation],button,[role=button],label,th,td,pre,code,textarea,select,[role=tab],[role=menu],[aria-hidden='true']";
		const NESTED = "p,li,ul,ol,dl,blockquote";
		const blocks = vis.filter((el) => el.matches(BLOCK) && !el.closest(SKIP)).slice(0, 80);
		for (const el of blocks) {
			const lines: number[] = [];
			let lineY = -1e9;
			let budget = 3000;
			const fs = px(getComputedStyle(el).fontSize) || 16;
			const walk = (n: Node) => {
				for (const c of n.childNodes) {
					if (budget <= 0) return;
					if (c.nodeType === 1) {
						if ((c as El).matches(NESTED) || !visible(c as El)) continue;
						walk(c);
					} else if (c.nodeType === 3) {
						const data = c.nodeValue ?? "";
						const range = document.createRange();
						for (let i = 0; i < data.length && budget > 0; i++, budget--) {
							range.setStart(c, i);
							range.setEnd(c, i + 1);
							const r = range.getClientRects()[0];
							if (!r || r.width <= 0) continue;
							const cy = r.top + r.height / 2;
							if (cy > lineY + fs * 0.6) {
								lines.push(0);
								lineY = cy;
							}
							lines[lines.length - 1]++;
						}
					}
				}
			};
			walk(el);
			if (lines.length < 2 || fs < 12) continue;
			const longest = Math.max(...lines);
			const body = lines.length >= 3 ? lines.slice(0, -1) : lines.slice(0, 1);
			const typical = [...body].sort((a, b) => a - b)[Math.floor(body.length / 2)];
			const bw = el.getBoundingClientRect().width;
			if (longest > o.lineError)
				add(
					"line-length",
					"line-length-max",
					"error",
					`a line of ${sel(el)} holds ${longest} characters (at most ${o.lineError})`,
					el
				);
			else if (typical > o.lineMax)
				add(
					"line-length",
					"line-length",
					"warn",
					`${sel(el)} sets ${typical} characters per line (45 to ${o.lineMax})`,
					el
				);
			else if (typical < o.lineMin && lines.length >= 3 && bw < vw * 0.9)
				add(
					"line-length",
					"line-length",
					"warn",
					`${sel(el)} sets ${typical} characters per line (${o.lineMin} to ${o.lineMax})`,
					el
				);
		}
	}

	// ── off-scale ────────────────────────────────────────────────────────────────────────────────
	// The scales are read from the page's own `--ca-*` tokens, resolved in a probe element (so a theme, a
	// density or a font scale is what they are NOW). Text whose computed font size or line height, a box whose
	// radius or shadow, or an element whose transition or animation duration is not a step of its scale. Elements
	// of the library are left alone (their values are tokens by construction); a page with no tokens of a kind
	// has no scale to judge by and gets no finding of that kind.
	if (want("off-scale")) {
		const names = (prefixes: string[], not: RegExp = /$^/) => {
			const found = new Set<string>();
			const walk = (list: CSSRuleList) => {
				for (const r of list) {
					if (r instanceof CSSStyleRule) {
						for (const n of r.style)
							if (prefixes.some((p) => n.startsWith(p)) && !not.test(n)) found.add(n);
					} else if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
				}
			};
			for (const sheet of document.styleSheets) {
				try {
					walk(sheet.cssRules);
				} catch {
					// a sheet of another origin cannot be read
				}
			}
			return [...found];
		};
		const probe = document.createElement("div");
		probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;font-size:100px";
		document.body.append(probe);
		const read = (prop: string, token: string, get: (cs: CSSStyleDeclaration) => string) => {
			const prev = probe.style.getPropertyValue(prop);
			probe.style.setProperty(prop, `var(${token})`);
			const v = get(getComputedStyle(probe));
			if (prev) probe.style.setProperty(prop, prev);
			else probe.style.removeProperty(prop);
			return v;
		};
		const sizes = names(["--ca-font-size-"]).map((n) =>
			px(read("font-size", n, (c) => c.fontSize))
		);
		const ratios = names(["--ca-line-height-"]).map(
			(n) => px(read("line-height", n, (c) => c.lineHeight)) / 100
		);
		const radii = names(["--ca-radius-"], /-(base|scale)$/).map((n) =>
			px(read("border-top-left-radius", n, (c) => c.borderTopLeftRadius))
		);
		const shadows = names(["--ca-shadow-", "--ca-elevation-"]).map((n) =>
			read("box-shadow", n, (c) => c.boxShadow)
		);
		const secs = (v: string) => (v.endsWith("ms") ? px(v) / 1000 : px(v));
		const durations = names(["--ca-duration-", "--ca-enter-", "--ca-paint-"]).map((n) =>
			secs(read("transition-duration", n, (c) => c.transitionDuration))
		);
		probe.remove();
		const tol = o.scaleTolerance;
		const near = (list: number[], v: number, t = tol) => list.some((x) => Math.abs(x - v) <= t);
		const groups = new Map<string, { els: El[]; what: string }>();
		const note = (key: string, what: string, el: El) => {
			const g = groups.get(key) ?? { els: [], what };
			g.els.push(el);
			groups.set(key, g);
		};
		for (const el of vis) {
			if (isLib(el) || el.closest("svg")) continue;
			const cs = getComputedStyle(el);
			if (sizes.length && ownText(el) !== "") {
				const fs = px(cs.fontSize);
				if (!near(sizes, fs) && setByApp(el, ["font-size"], true))
					note(
						`off-scale-type|font-size ${fs}px`,
						`font-size ${fs}px is not a step of the type scale (${[...new Set(sizes)]
							.sort((a, b) => a - b)
							.map(num)
							.join(", ")}px)`,
						el
					);
				if (ratios.length && cs.lineHeight !== "normal") {
					const ratio = px(cs.lineHeight) / fs;
					if (!near(ratios, ratio, 0.015) && setByApp(el, ["line-height"], true))
						note(
							`off-scale-type|line-height ${ratio.toFixed(2)}`,
							`line-height ${ratio.toFixed(2)} is not a step of the line-height scale (${[...new Set(ratios)].sort((a, b) => a - b).join(", ")})`,
							el
						);
				}
			}
			if (radii.length) {
				const r = el.getBoundingClientRect();
				for (const v of [
					cs.borderTopLeftRadius,
					cs.borderTopRightRadius,
					cs.borderBottomRightRadius,
					cs.borderBottomLeftRadius,
				].flatMap((x) => x.split(" "))) {
					if (v.endsWith("%") || px(v) === 0 || px(v) >= Math.min(r.width, r.height) / 2) continue;
					if (
						!near(radii, px(v)) &&
						setByApp(
							el,
							[
								"border-radius",
								"border-top-left-radius",
								"border-top-right-radius",
								"border-bottom-right-radius",
								"border-bottom-left-radius",
							],
							false
						)
					) {
						note(
							`off-scale-radius|${px(v)}`,
							`border-radius ${px(v)}px is not a step of the radius scale (${[...new Set(radii)]
								.sort((a, b) => a - b)
								.map((x) => num(x * 10) / 10)
								.join(", ")}px)`,
							el
						);
						break;
					}
				}
			}
			if (
				shadows.length &&
				cs.boxShadow !== "none" &&
				!shadows.includes(cs.boxShadow) &&
				setByApp(el, ["box-shadow"], false)
			)
				note(
					`off-scale-shadow|${cs.boxShadow}`,
					`box-shadow "${cs.boxShadow.slice(0, 60)}" is not a step of the shadow scale (--ca-shadow-*)`,
					el
				);
			if (durations.length)
				for (const d of [
					...cs.transitionDuration.split(","),
					...cs.animationDuration.split(","),
				].map((x) => secs(x.trim())))
					if (
						d !== 0 &&
						!near(durations, d, 0.001) &&
						setByApp(
							el,
							["transition", "transition-duration", "animation", "animation-duration"],
							false
						)
					) {
						note(
							`off-scale-duration|${d}`,
							`duration ${d * 1000}ms is not a step of the duration scale (${[...new Set(durations)]
								.sort((a, b) => a - b)
								.map((x) => `${num(x * 1000)}ms`)
								.join(", ")})`,
							el
						);
						break;
					}
		}
		for (const [key, g] of groups)
			add(
				"off-scale",
				key.split("|")[0],
				"warn",
				`${g.what}${g.els.length > 1 ? `, on ${g.els.length} elements` : ""}`,
				g.els[0]
			);
	}

	// ── reimplemented-component ──────────────────────────────────────────────────────────────────
	// Markup written by hand where the library has the component. Always the app's: the library's own
	// elements are skipped. A clickable box with no role (`cursor: pointer` on a div, a span, a li... that is not
	// in a control and holds none, and whose parent is not pointer already), a fixed scrim over most of the page
	// (a translucent background or a backdrop filter) that is not a library overlay, a `tablist`, a
	// `radiogroup` of radios or a row of `aria-pressed` buttons the library did not render, a native
	// `alert`/`confirm`/`prompt` (recorded by `observeNativeDialogs`), a `target=_blank` link that is not an `ExternalLink`.
	if (want("reimplemented-component")) {
		const NOT_CONTROLS = "div,span,li,p,section,article,img,svg,td,tr,h1,h2,h3,h4,h5,h6";
		const hasRole = (el: El) => el.hasAttribute("role");
		for (const el of vis) {
			if (!el.matches(NOT_CONTROLS) || hasRole(el) || isLib(el) || el.closest(interactive))
				continue;
			if (el.querySelector(interactive)) continue;
			if (getComputedStyle(el).cursor !== "pointer") continue;
			const up = el.parentElement;
			if (up && getComputedStyle(up).cursor === "pointer") continue;
			add(
				"reimplemented-component",
				"reimplemented-component",
				"error",
				`${short(el)} is clickable (cursor: pointer) but has no role, name or keyboard support; use Button (or Card with onclick or href)`,
				el,
				{ owner: "app" }
			);
		}
		const alpha = (c: string) => {
			if (c === "transparent") return 0;
			const rgba = /^rgba\(([^)]*)\)$/.exec(c);
			if (rgba) return parseFloat(rgba[1].split(",")[3] ?? "1");
			if (/^rgb\(/.test(c)) return 1;
			const slash = /\/\s*([\d.]+%?)\s*\)$/.exec(c);
			return slash ? parseFloat(slash[1]) / (slash[1].endsWith("%") ? 100 : 1) : 1;
		};
		for (const el of vis) {
			if (isLib(el) || el.tagName === "DIALOG" || el.children.length === 0) continue;
			const cs = getComputedStyle(el);
			if (cs.position !== "fixed" || cs.pointerEvents === "none") continue;
			const r = el.getBoundingClientRect();
			if (r.width * r.height < vw * vh * 0.9) continue;
			const a = alpha(cs.backgroundColor);
			const blur = (cs.backdropFilter && cs.backdropFilter !== "none") || false;
			if ((a > 0 && a < 1) || blur)
				add(
					"reimplemented-component",
					"reimplemented-component",
					"error",
					`${sel(el)} is a fixed backdrop over the whole page, made by hand; use Dialog, Sheet or Drawer`,
					el,
					{ owner: "app" }
				);
		}
		for (const el of vis) {
			if (isLib(el)) continue;
			const role = el.getAttribute("role");
			let use = "";
			if (role === "tablist") use = "Tabs";
			else if (role === "radiogroup" && el.querySelectorAll("[role=radio]").length >= 2)
				use = "SegmentedControl or RadioGroup";
			else if ([...el.children].filter((c) => c.matches("button[aria-pressed]")).length >= 2)
				use = "ToggleGroup or SegmentedControl";
			if (use)
				add(
					"reimplemented-component",
					"reimplemented-component",
					"warn",
					`${sel(el)} is ${role ? `a ${role}` : "a row of toggle buttons"} made by hand; use ${use}`,
					el,
					{ owner: "app" }
				);
		}
		const natives =
			(window as unknown as { __caNative?: { kind: string; message: string }[] }).__caNative ?? [];
		const USE: Record<string, string> = {
			alert: "Toaster or AlertDialog",
			confirm: "AlertDialog",
			prompt: "Dialog with a TextField",
		};
		for (const n of natives)
			add(
				"reimplemented-component",
				"reimplemented-component",
				"error",
				`window.${n.kind}(${JSON.stringify(n.message.slice(0, 40))}) was called; use ${USE[n.kind] ?? "a Dialog"}`,
				null,
				{ owner: "app" }
			);
		for (const el of vis)
			if (el.matches("a[target=_blank]") && !isLib(el))
				add(
					"reimplemented-component",
					"reimplemented-component",
					"warn",
					`${short(el)} opens a new tab by hand; use ExternalLink (it sets rel, names the new tab and shows the icon)`,
					el,
					{ owner: "app" }
				);
	}

	// ── contract ─────────────────────────────────────────────────────────────────────────────────
	// A library component used against its contract; the app's to fix. A library dialog with no accessible
	// name (`title`, or `aria-label`/`aria-labelledby` that resolve to text); a library control with no accessible
	// name (icon-only without `aria-label`); a library collection with no item and no empty state; an
	// element of the app whose `z-index` lies among the `--ca-z-*` layers without being one of them.
	if (want("contract")) {
		// A dialog is named by a label only; a control also by its content.
		const named = (el: El, fromContent = true): boolean => {
			if (el.getAttribute("aria-label")?.trim()) return true;
			for (const id of (el.getAttribute("aria-labelledby") ?? "").split(/\s+/))
				if (id && document.getElementById(id)?.textContent?.trim()) return true;
			if (el.getAttribute("title")?.trim()) return true;
			if (!fromContent) return false;
			const read = (n: Node): string =>
				n.nodeType === 3
					? (n.nodeValue ?? "")
					: n.nodeType === 1 && (n as El).getAttribute("aria-hidden") !== "true"
						? (n as El).tagName === "IMG"
							? ((n as El).getAttribute("alt") ?? "")
							: [...n.childNodes].map(read).join("")
						: "";
			return read(el).trim() !== "";
		};
		for (const d of vis)
			if (d.matches("dialog,[role=alertdialog]") && isLib(d) && !named(d, false))
				add(
					"contract",
					"contract",
					"error",
					`${sel(d)} has no title or accessible name; pass title to Dialog (or aria-label)`,
					d,
					{ owner: "app" }
				);
		for (const c of vis)
			if (c.matches("button,a[href],[role=button]") && isLib(c) && !named(c))
				add(
					"contract",
					"contract",
					"error",
					`${sel(c)} has no accessible name (an icon with no label); pass aria-label to Button or IconButton`,
					c,
					{ owner: "app" }
				);
		const EMPTY = "[class*=empty],[data-empty],[data-state=empty],[role=status]";
		for (const c of vis) {
			if (
				!c.matches(
					"ul,ol,table,[role=list],[role=grid],[role=listbox],[role=feed],[role=table],[role=treegrid]"
				)
			)
				continue;
			// A collection of the library: its own element is `ca-*`, or it is the table inside the library's table root.
			if (!isLib(c) && !(c.parentElement && isLib(c.parentElement))) continue;
			if (
				c.closest("[aria-busy='true']") ||
				c.querySelector(EMPTY) ||
				c.parentElement?.querySelector(EMPTY)
			)
				continue;
			const items = [
				...c.querySelectorAll("li,tbody tr,[role=listitem],[role=option],[role=article]"),
			].filter(visible);
			if (!items.length)
				add(
					"contract",
					"contract",
					"error",
					`${sel(c)} has no item and no empty state; add an EmptyState`,
					c,
					{ owner: "app" }
				);
		}
		const probe = document.createElement("div");
		probe.style.cssText = "position:absolute;visibility:hidden";
		document.body.append(probe);
		const layers = new Map<string, number>();
		const walkZ = (list: CSSRuleList) => {
			for (const r of list) {
				if (r instanceof CSSStyleRule) {
					for (const n of r.style)
						if (n.startsWith("--ca-z-")) {
							probe.style.zIndex = `var(${n})`;
							const z = parseInt(getComputedStyle(probe).zIndex, 10);
							if (z) layers.set(n, z);
						}
				} else if ("cssRules" in r) walkZ((r as CSSGroupingRule).cssRules);
			}
		};
		for (const sheet of document.styleSheets) {
			try {
				walkZ(sheet.cssRules);
			} catch {
				// a sheet of another origin cannot be read
			}
		}
		probe.remove();
		if (layers.size) {
			const values = [...layers.values()];
			const lowest = Math.min(...values);
			const list = [...layers]
				.sort((a, b) => a[1] - b[1])
				.map(([n, z]) => `${n.slice(2)} ${z}`)
				.join(", ");
			for (const el of vis) {
				if (isLib(el)) continue;
				const cs = getComputedStyle(el);
				const z = parseInt(cs.zIndex, 10);
				const stacks =
					cs.position !== "static" ||
					/flex|grid/.test(el.parentElement ? getComputedStyle(el.parentElement).display : "");
				if (Number.isFinite(z) && stacks && z >= lowest && !values.includes(z))
					add(
						"contract",
						"contract",
						"error",
						`${sel(el)} has z-index ${z}, among the library's layers (${list}); use a --ca-z-* token`,
						el,
						{ owner: "app" }
					);
			}
		}
	}

	// ── part-override ────────────────────────────────────────────────────────────────────────────
	// A rule of the app (outside the library's `ca.*` layers) whose selector names a `ca-*` class that
	// `dist/parts.json` does not list as stable, and which matches something on this page. Reported with the
	// hooks the component does document (its variables and data attributes) when the part is a known internal one.
	if (want("part-override") && parts) {
		const stable = new Set(parts.stable);
		const reported = new Set<string>();
		for (const rule of appRules()) {
			const classes = [...new Set(rule.selectorText.match(/\.ca-[\w-]+/g) ?? [])].map((c) =>
				c.slice(1)
			);
			for (const cls of classes) {
				if (stable.has(cls) || reported.has(`${cls}|${rule.selectorText}`)) continue;
				let el: El | null = null;
				try {
					el = document.querySelector(rule.selectorText);
				} catch {
					continue;
				}
				if (!el) continue;
				reported.add(`${cls}|${rule.selectorText}`);
				const known = parts.internal[cls];
				const props = [...rule.style].slice(0, 4).join(", ");
				add(
					"part-override",
					"part-override",
					"warn",
					`the CSS of the app "${rule.selectorText.slice(0, 60)}" sets ${props || "styles"} on .${cls}, ${known ? `an internal part of ${known.component}` : "not a part of the library"}; ${known?.hooks.length ? `use ${known.hooks.slice(0, 4).join(", ")}` : "use a documented part, variable or data attribute (list_parts)"}`,
					el,
					{ owner: "app" }
				);
			}
		}
	}

	return { findings: out };
}

/**
 * Records every native `alert`, `confirm` and `prompt` call, for `reimplemented-component`. Register it in the
 * page BEFORE the app runs (`await page.addInitScript(observeNativeDialogs)`); in a DOM test call it once. It
 * calls the original afterwards, so a Playwright `dialog` handler still sees it. Self-contained: Playwright
 * serialises it.
 */
export function observeNativeDialogs(): void {
	const w = window as unknown as Record<string, unknown> & {
		__caNative?: { kind: string; message: string }[];
	};
	if (w.__caNative) return;
	const log: { kind: string; message: string }[] = [];
	w.__caNative = log;
	for (const kind of ["alert", "confirm", "prompt"]) {
		const original = w[kind] as (...args: unknown[]) => unknown;
		w[kind] = function (this: unknown, ...args: unknown[]) {
			log.push({ kind, message: String(args[0] ?? "") });
			return original.apply(this, args);
		};
	}
}

/** Two animation frames: what a style or media change set off has started. Runs in the page. */
const frames = () => {
	const { promise, resolve } = Promise.withResolvers<void>();
	requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
	return promise;
};

/**
 * Runs the detectors on a rendered page and returns the findings, errors first. `target` is a Playwright
 * `Page` or the `Window` this code runs in; see the table at the top for what each detector needs. `opts.only`
 * limits the run to some of {@link PAGE_DETECTORS}; any threshold of {@link PAGE_DEFAULTS} may be given;
 * `opts.parts` is `dist/parts.json`, for `part-override`.
 *
 * The page is put back as it was: the viewport after `reflow`, the media emulation after `reduced-motion`,
 * the root font size and the probe stylesheet after `text-zoom` and `text-spacing`, focus and scroll after
 * `focus-obscured`. Run it after the screenshot all the same.
 */
export async function detectPage(
	target: Window | PageLike,
	opts: PageDetectOptions = {}
): Promise<Finding[]> {
	const { only: asked, parts, coarse, ...thresholds } = opts;
	for (const name of asked ?? [])
		if (!(PAGE_DETECTORS as readonly string[]).includes(name))
			throw new Error(`unknown detector: ${name}`);
	const only = asked?.length ? asked : null;
	const o = { ...PAGE_DEFAULTS, ...thresholds };
	const want = (name: PageDetectorName) => !only || only.includes(name);
	const named = (name: PageDetectorName) => !!only && only.includes(name);
	const page: PageLike | null =
		"evaluate" in target && typeof target.evaluate === "function" ? target : null;
	const run = <A, R>(fn: (arg: A) => R, arg?: A): Promise<R> =>
		page
			? (page.evaluate(fn as (a: never) => unknown, arg) as Promise<R>)
			: Promise.resolve(fn(arg as A));
	if (named("part-override") && !parts)
		throw new Error("part-override needs `parts`: the library's dist/parts.json");
	if (named("reflow") && !page?.setViewportSize)
		throw new Error("reflow needs a Playwright page: it resizes the viewport (setViewportSize)");
	if (named("reduced-motion") && !page?.emulateMedia)
		throw new Error(
			"reduced-motion needs a Playwright page: it emulates a media feature (emulateMedia)"
		);

	const args: Args = { only, o, coarse: coarse ?? null, parts: parts ? indexParts(parts) : null };
	const phase = async (p: Phase) => (await run(inPage, [p, args] as [Phase, Args])).findings;
	const out: Finding[] = [];
	await run(() => window.scrollTo(0, 0));
	out.push(...(await phase("static")));

	// text-spacing and text-zoom: mark what is cut now, change the page, report what is cut that was not (and
	// what overlaps that did not), and put the page back.
	for (const [name, on, off] of [
		["text-spacing", "spacing-on", "spacing-off"],
		["text-zoom", "zoom-on", "zoom-off"],
	] as const) {
		if (!want(name)) continue;
		const overlaps = () => run(auditLayout, { scope: "body" });
		await phase("cut-mark");
		const before = await overlaps();
		await phase(on);
		try {
			const after = await overlaps();
			out.push(...(await phase(`cut-new:${name}`)));
			for (const m of after)
				if (m.startsWith("overlap ") && !before.includes(m))
					out.push({
						detector: name,
						rule: name,
						severity: "error",
						message: `text ${m} (${name === "text-zoom" ? `root font size x${o.zoom}` : "text spacing of WCAG 1.4.12"})`,
						owner: "unknown",
					});
		} finally {
			await phase(off);
			await run(() => {
				for (const el of document.querySelectorAll("[data-ca-cut]"))
					el.removeAttribute("data-ca-cut");
			});
		}
	}

	if (want("reflow") && page?.setViewportSize) {
		const was = await run(() => ({ width: innerWidth, height: innerHeight }));
		await page.setViewportSize({ width: o.reflowWidth, height: was.height });
		try {
			await run(frames);
			out.push(...(await phase("reflow")));
		} finally {
			await page.setViewportSize(was);
		}
	}

	if (want("reduced-motion") && page?.emulateMedia) {
		const reduced = await run(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
		if (!reduced) await page.emulateMedia({ reducedMotion: "reduce" });
		try {
			await run(frames);
			out.push(...(await phase("motion")));
		} finally {
			if (!reduced) await page.emulateMedia({ reducedMotion: null });
		}
	}

	if (want("focus-obscured")) {
		if (!page) out.push(...(await phase("focus-all")));
		else {
			// The real Tab key, so what the browser scrolls into view is what is judged.
			await phase("focus-reset");
			try {
				for (let i = 0; i < o.focusMax; i++) {
					await page.keyboard.press("Tab");
					const { findings, more } = await run(inPage, ["focus-step", args] as [Phase, Args]);
					out.push(...findings);
					if (!more) break;
				}
			} finally {
				await phase("focus-clean");
				await run(() => window.scrollTo(0, 0));
			}
		}
	}

	const rank = { error: 0, warn: 1 };
	return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
