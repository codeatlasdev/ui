/**
 * What `contrast-text` (#2416) reads behind a text. It runs in the page: {@link installBackdrop} is sent by its source
 * and defines `window.__caContrast`, so it uses nothing from outside. Every colour is resolved by the browser on a
 * canvas (oklch, `color-mix()`, `color(srgb …)`), and composited with the alpha of each ancestor fill and `opacity`.
 */
export type Rgb = number[];
/** The colours as seen, `"unmeasured"` over a picture, `null` when the text paints nothing. */
export type Seen = { fg: Rgb; bg: Rgb } | "unmeasured" | null;
export type Contrast = (el: Element, color: string, alpha: number, from: DOMRect) => Seen;

export function installBackdrop(): void {
	const ctx = Object.assign(document.createElement("canvas"), { width: 2, height: 1 }).getContext(
		"2d",
		{ willReadFrequently: true }
	);
	if (!ctx) return; // a DOM with no canvas paints nothing
	const paints = new Map<string, number[]>();
	// Over black the pixel is the premultiplied colour; what white adds to it is what shows through.
	const paint = (css: string): number[] => {
		let p = paints.get(css);
		if (p) return p;
		ctx.fillStyle = "#000";
		ctx.fillRect(0, 0, 1, 1);
		ctx.fillStyle = "#fff";
		ctx.fillRect(1, 0, 1, 1);
		ctx.fillStyle = "rgba(0,0,0,0)"; // what stays when the value does not parse
		ctx.fillStyle = css;
		ctx.fillRect(0, 0, 2, 1);
		const d = ctx.getImageData(0, 0, 2, 1).data;
		p = [d[0], d[1], d[2], 1 - (d[4] - d[0]) / 255];
		paints.set(css, p);
		return p;
	};
	// A list of layers reads "none, none" when a card declares two and paints neither.
	const pictured = (image: string) => !!image && !/^(none(, )?)+$/.test(image);
	type Layer = { fill: number[]; opacity: number; picture: boolean; blur: boolean };
	const styles = new Map<Element, CSSStyleDeclaration>();
	const style = (el: Element) => {
		let s = styles.get(el);
		if (!s) styles.set(el, (s = getComputedStyle(el)));
		return s;
	};
	const layer = (el: Element): Layer => {
		const s = style(el);
		let fill = paint(s.backgroundColor);
		// The ground of a sliding pill is often its `::before`: it counts when it is as large as the box (only a positioned one can be).
		const own = getComputedStyle(el, "::before");
		const r = el.getBoundingClientRect();
		if (parseFloat(own.width) * parseFloat(own.height) > r.width * r.height * 0.9) {
			const p = paint(own.backgroundColor);
			fill = p.map((v, i) => v + fill[i] * (1 - p[3]));
		}
		const filter = s.getPropertyValue("backdrop-filter");
		return {
			fill,
			opacity: Number(s.opacity || 1),
			picture: pictured(s.backgroundImage),
			blur: !!filter && filter !== "none",
		};
	};
	const chains = new Map<Element, Layer[]>();
	const chain = (el: Element): Layer[] => {
		let c = chains.get(el);
		if (!c) {
			const up = el.parentElement ? chain(el.parentElement) : [];
			chains.set(el, (c = [...up, layer(el)]));
		}
		return c;
	};
	// Boxes that are not ancestors and can sit behind a text: a positioned fill (a sliding thumb), a picture, a shape of
	// a drawing. A filled `rect` is its box, so its colour counts; any other shape is a picture.
	const MEDIA = "img,video,canvas,picture";
	const behind = [...document.body.querySelectorAll("*")].flatMap((el) => {
		const s = style(el);
		const shape = el.matches("rect,circle,ellipse,path,polygon") && !/^(none)?$/.test(s.fill);
		const media = el.matches(MEDIA) || (shape && !el.matches("rect"));
		if (!media && !shape && s.position !== "absolute" && s.position !== "fixed") return [];
		const l = layer(el);
		if (shape) l.fill = paint(s.fill).map((v) => v * Number(s.fillOpacity || 1));
		if (!media && !l.picture && !(l.fill[3] > 0)) return [];
		if (s.visibility === "hidden" || l.opacity === 0) return [];
		const r = el.getBoundingClientRect();
		return r.width > 1 && r.height > 1 ? [{ el, r, l, media }] : [];
	});
	// The mesh of the glass and frosted styles: a fixed pseudo element behind every box with no fill of its own.
	const page = [document.documentElement, document.body];
	const mesh = page.some((el) => {
		const s = getComputedStyle(el, "::before");
		return s.position === "fixed" && pictured(s.backgroundImage);
	});
	/** The `z-index` of the first positioned box from below `root` down to `el`; `null` when none is. */
	const level = (el: Element, root: Element) => {
		const path: Element[] = [];
		for (let n: Element | null = el; n && n !== root; n = n.parentElement) path.unshift(n);
		const s = path.map(style).find((c) => c.position && c.position !== "static");
		return s ? Number(s.zIndex) || 0 : null;
	};
	const under = (box: Element, el: Element) => {
		let root = box.parentElement as Element;
		while (!root.contains(el)) root = root.parentElement as Element;
		const [b, t] = [level(box, root), level(el, root)];
		const first = !!(box.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
		if (b === null) return t === null ? first : t >= 0;
		return t === null ? b < 0 : t > b || (t === b && first);
	};
	const over = (base: Rgb, p: number[]) => base.map((v, i) => p[i] + v * (1 - p[3]));
	// `opacity` fades a whole group: what the element paints, mixed back into what is under it.
	const render = (layers: Layer[], i: number, base: Rgb, text: number[] | null): Rgb => {
		if (i === layers.length) return text ? over(base, text) : base;
		const inner = render(layers, i + 1, over(base, layers[i].fill), text);
		return base.map((v, c) => v + (inner[c] - v) * layers[i].opacity);
	};
	const w = window as unknown as { __caContrast?: Contrast };
	w.__caContrast = (el, color, alpha, from) => {
		const text = paint(color).map((v) => v * alpha);
		let layers = chain(el);
		let dirty = false;
		let top: Element | null = null;
		for (let i = 0, n: Element | null = el; i < layers.length; i++) {
			const l = layers[layers.length - 1 - i];
			if (!top && !l.picture && l.fill[3] > 0.999) top = n;
			n = n?.parentElement ?? null;
		}
		for (const l of layers) dirty = l.picture || (l.fill[3] > 0.999 ? false : dirty || l.blur);
		if (mesh && (!top || page.includes(top as HTMLElement))) dirty = true;
		for (const b of behind) {
			const { r } = b;
			if (r.left > from.left + 1 || r.right < from.right - 1) continue;
			if (r.top > from.top + 1 || r.bottom < from.bottom - 1) continue;
			if (b.el.contains(el) || el.contains(b.el) || (top && !top.contains(b.el))) continue;
			if (!under(b.el, el)) continue;
			if (b.media || b.l.picture) dirty = true;
			else layers = layers.concat(b.l);
		}
		if (text[3] === 0) return dirty ? "unmeasured" : null;
		if (dirty) return "unmeasured";
		const scheme = style(document.documentElement).colorScheme;
		const canvas = scheme === "dark" || scheme === "only dark" ? [18, 18, 18] : [255, 255, 255];
		return { fg: render(layers, 0, canvas, text), bg: render(layers, 0, canvas, null) };
	};
}
