/** Opens the folded blocks around the element a hash names. Chromium and Firefox do it natively; not every browser does. */
export function openTarget(doc: Document, hash: string): void {
	let id = hash.slice(1);
	try {
		id = decodeURIComponent(id);
	} catch {
		return;
	}
	const target = id ? doc.getElementById(id) : null;
	let opened = false;
	for (let fold = target?.closest("details"); fold; fold = fold.parentElement?.closest("details")) {
		opened ||= !fold.open;
		fold.open = true;
	}
	// The browser scrolled, or gave up, while the block was closed.
	if (opened) target?.scrollIntoView();
}
