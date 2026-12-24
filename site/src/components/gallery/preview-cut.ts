/** A card shows whole things or nothing: what an edge would cut through (a word, a control, a row) is left out. */
const CLIPS = /hidden|clip|auto|scroll/;
/** Taller than this and it is a surface, which may run off the card: only what it holds is left out. */
const SURFACE = 96;
const WHOLE = "button, input, textarea, select, label, canvas, .ca-chart-wrap";
/** A block of the demo's own stack with less than this share of it on the card is a stump. */
const SHOWN = 0.6;

export function trimCuts(root: HTMLElement, host: HTMLElement) {
	const all = [...root.querySelectorAll<HTMLElement>("*")];
	for (const el of all) el.classList.remove("preview__cut");
	// A pinned action bar covers what is behind it: its upper edge cuts too.
	const bar = root.querySelector(".ca-sticky-actions");
	const top = bar?.getBoundingClientRect().top;
	const cut = all.filter((el) => {
		const box = el.getBoundingClientRect();
		// Under 4px is a visually hidden element.
		if (box.width < 4 || box.height < 4) return false;
		const words = [...el.childNodes].some(
			(n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()
		);
		const surface = !words && !el.matches(WHOLE);
		if (surface && box.height > SURFACE) return false;
		if (
			top !== undefined &&
			!bar!.contains(el) &&
			!el.contains(bar) &&
			box.top < top - 2 &&
			box.bottom > top + 4
		)
			return true;
		// A track wider than a frame scrolls in it: no frame around that one cuts its side.
		let runs = false;
		for (let p = el.parentElement; p && p !== host.parentElement; p = p.parentElement) {
			const style = getComputedStyle(p);
			const x = CLIPS.test(style.overflowX);
			const y = CLIPS.test(style.overflowY);
			if (!x && !y) continue;
			// One that says the text goes on with an ellipsis is left as it is.
			if (style.textOverflow === "ellipsis") return false;
			const frame = p.getBoundingClientRect();
			// A track wider than its frame runs on by design: what it holds is judged, not the track.
			if (x && surface && box.width > frame.width) runs = true;
			if (
				x &&
				!runs &&
				((box.left < frame.right && box.right > frame.right + 3) ||
					(box.right > frame.left && box.left < frame.left - 3))
			)
				return true;
			if (
				y &&
				((box.top < frame.bottom && box.bottom > frame.bottom + 4) ||
					(box.bottom > frame.top && box.top < frame.top - 4))
			)
				return true;
		}
		return false;
	});
	// A surface running off the card with nothing left in it would be an empty box: it goes too.
	const gone = new Set(cut);
	const { top: start, bottom: end, height } = host.getBoundingClientRect();
	const shows = (el: Element): boolean =>
		!gone.has(el as HTMLElement) &&
		(el.matches(`${WHOLE}, img, svg, iframe, video`) ||
			[...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) ||
			[...el.children].some(shows));
	for (const el of all) {
		const box = el.getBoundingClientRect();
		if (box.height > SURFACE / 2 && box.bottom > end + 4 && !shows(el)) cut.push(el);
	}
	// The second calendar or code block of a demo, of which the card only has the start.
	const stack = root.childElementCount > 1 ? root : root.firstElementChild;
	for (const el of [...(stack?.children ?? [])].slice(1) as HTMLElement[]) {
		const box = el.getBoundingClientRect();
		const before = el.previousElementSibling!.getBoundingClientRect();
		const stacked = before.bottom <= box.top + 1;
		// A code block whose code is left out would be a header over nothing.
		const emptied = [...el.querySelectorAll<HTMLElement>("pre, pre *")].some((n) => gone.has(n));
		// Only under a picture that is already half full: a shell under its own switch is the demo.
		const late = box.top - start > height / 2;
		if (stacked && late && box.height > SURFACE && (emptied || end - box.top < box.height * SHOWN))
			cut.push(el);
	}
	// A card left with its title over nothing says nothing: a small icon beside the missing words does not count.
	const says = (el: Element): boolean =>
		!gone.has(el as HTMLElement) &&
		(el.matches(`${WHOLE}, img, iframe, video, .ca-skeleton, [data-skeleton]`) ||
			(el.matches("svg") && el.getBoundingClientRect().height > SURFACE / 2) ||
			[...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) ||
			[...el.children].some(says));
	for (const card of root.querySelectorAll<HTMLElement>(".ca-card")) {
		const body = [...card.children].filter((c) => !c.matches(".ca-card__header"));
		if (body.length && body.length < card.childElementCount && !body.some(says)) cut.push(card);
	}
	// A label whose field was left out names nothing.
	for (const el of all)
		if (el instanceof HTMLLabelElement && el.control && gone.has(el.control)) cut.push(el);
	// Hidden after every box is read: nothing here moves the others.
	for (const el of cut) el.classList.add("preview__cut");
}
