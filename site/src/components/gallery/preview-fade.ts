/** What a card's picture cuts, it fades: whatever clips or scrolls text or a control gets a soft edge on that side. */
const SIDES = ["left", "right", "top", "bottom"] as const;
const CONTENT =
	"button, input, textarea, select, canvas, [role='slider'], [role='switch'], [role='tab']";
const CLIPS = /hidden|clip|auto|scroll/;

function boxes(el: Element): DOMRect[] {
	if (el.matches(CONTENT)) return [el.getBoundingClientRect()];
	const range = document.createRange();
	return [...el.childNodes].flatMap((node) => {
		if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return [];
		range.selectNodeContents(node);
		return [...range.getClientRects()];
	});
}

export function fadeCuts(root: HTMLElement) {
	const all = [...root.querySelectorAll<HTMLElement>("*")];
	for (const el of all) for (const side of SIDES) el.classList.remove(`preview__fade-${side}`);
	const found = new Map<HTMLElement, Set<(typeof SIDES)[number]>>();
	for (const el of all) {
		for (const box of boxes(el)) {
			// Under 4px is a visually hidden element.
			if (box.width < 4 || box.height < 4) continue;
			for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
				const style = getComputedStyle(p);
				const x = CLIPS.test(style.overflowX);
				const y = CLIPS.test(style.overflowY);
				if (!x && !y) continue;
				// One that fades itself, or says the text goes on with an ellipsis, is left as it is.
				if (style.maskImage !== "none" || style.textOverflow === "ellipsis") break;
				const frame = p.getBoundingClientRect();
				const cut: (typeof SIDES)[number][] = [];
				if (x && box.left < frame.left - 2) cut.push("left");
				if (x && box.right > frame.right + 2) cut.push("right");
				if (y && box.top < frame.top - 4) cut.push("top");
				if (y && box.bottom > frame.bottom + 4) cut.push("bottom");
				if (!cut.length) continue;
				const sides = found.get(p) ?? new Set();
				cut.forEach((side) => sides.add(side));
				found.set(p, sides);
				break;
			}
		}
	}
	for (const [el, sides] of found)
		for (const side of sides) el.classList.add(`preview__fade-${side}`);
}
