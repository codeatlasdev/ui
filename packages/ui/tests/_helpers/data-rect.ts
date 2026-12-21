// A layout for happy-dom, which lays nothing out: an element's box is its `data-r="left top width height"` and a
// text's rects are its parent's box. Call once per file, after `GlobalRegistrator.register()`.

const box = (el: Element | null) =>
	(el as HTMLElement | null)?.dataset?.r?.split(" ").map(Number) ?? [0, 0, 0, 0];

export function layoutFromDataRect(): void {
	Element.prototype.getBoundingClientRect = function (this: Element) {
		const [x, y, w, h] = box(this);
		return new DOMRect(x, y, w, h);
	};
	Range.prototype.getClientRects = function (this: Range) {
		const [x, y, w, h] = box(this.startContainer.parentElement);
		return [new DOMRect(x, y, w, h)] as unknown as DOMRectList;
	};
}
