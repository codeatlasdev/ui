/**
 * What each selector names, in words that stay when the page around it changes: `button "Save"`, `div.card.wide`.
 * Digits are `#`, so "12 orders" is the same element tomorrow. Empty for a selector that finds nothing.
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
export function describeInPage(selectors: string[]): string[] {
	const find = (selector: string) => {
		try {
			return selector ? document.querySelector(selector) : null;
		} catch {
			return null; // a `data-testid` with a quote in it
		}
	};
	const nameOf = (el: Element) => {
		const by = el.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
		const labels = (el as HTMLInputElement).labels ?? [];
		return [
			el.getAttribute("aria-label"),
			by.map((id) => document.getElementById(id)?.textContent ?? "").join(" "),
			labels[0]?.textContent,
			...["alt", "placeholder", "title", "name"].map((a) => el.getAttribute(a)),
			el.textContent,
		].find((s) => s?.trim());
	};
	return selectors.map((selector) => {
		const el = find(selector);
		if (!el) return "";
		const kind = el.getAttribute("role") ?? el.tagName.toLowerCase();
		const name = nameOf(el)?.replace(/\d+/g, "#").replace(/\s+/g, " ").trim().slice(0, 60);
		if (name) return `${kind} "${name}"`;
		return [kind, ...[...el.classList].filter((c) => !c.startsWith("svelte-"))].join(".");
	});
}
