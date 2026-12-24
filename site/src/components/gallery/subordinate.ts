// A demo that draws a whole page brings an `h1` and a `main` of its own, next to the ones of the item page. The demo's
// files stay as they are (they are the code people copy): what it renders is read here as part of the page around it.
function demote(root: Element) {
	for (const title of root.querySelectorAll("h1:not([aria-level])")) {
		title.setAttribute("role", "heading");
		title.setAttribute("aria-level", "2");
	}
	for (const main of root.querySelectorAll("main:not([role])")) {
		main.setAttribute("role", "group");
		main.removeAttribute("id");
	}
}

/** An attachment: demotes what is in `root` now and what renders in it later. */
export function subordinate(root: Element) {
	const watch = new MutationObserver(() => demote(root));
	watch.observe(root, { childList: true, subtree: true });
	demote(root);
	return () => watch.disconnect();
}
