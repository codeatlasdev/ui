const COPIED = [
	"direction",
	"boxSizing",
	"width",
	"overflowX",
	"overflowY",
	"borderTopWidth",
	"borderRightWidth",
	"borderBottomWidth",
	"borderLeftWidth",
	"paddingTop",
	"paddingRight",
	"paddingBottom",
	"paddingLeft",
	"fontStyle",
	"fontVariant",
	"fontWeight",
	"fontStretch",
	"fontSize",
	"fontSizeAdjust",
	"lineHeight",
	"fontFamily",
	"textAlign",
	"textTransform",
	"textIndent",
	"letterSpacing",
	"wordSpacing",
	"tabSize",
] as const;

/**
 * Where the character at `index` sits inside a textarea, in px from the textarea's own top-left corner (scroll
 * included): the text is laid out again in a hidden copy with the same box and font, and the position of a marker
 * after it is read. `height` is one line.
 */
export function caretRect(
	el: HTMLTextAreaElement,
	index: number
): { left: number; top: number; height: number } {
	const style = getComputedStyle(el);
	const mirror = document.createElement("div");
	const s = mirror.style;
	s.position = "absolute";
	s.visibility = "hidden";
	s.whiteSpace = "pre-wrap";
	s.overflowWrap = "break-word";
	s.top = "0";
	s.left = "-9999px";
	for (const p of COPIED) (s as unknown as Record<string, string>)[p] = style[p];
	mirror.textContent = el.value.slice(0, index);
	const marker = document.createElement("span");
	marker.textContent = el.value.slice(index) || ".";
	mirror.append(marker);
	document.body.append(mirror);
	const left = marker.offsetLeft - el.scrollLeft;
	const top = marker.offsetTop - el.scrollTop;
	const height = Number.parseFloat(style.lineHeight) || marker.offsetHeight;
	mirror.remove();
	return { left, top, height };
}
