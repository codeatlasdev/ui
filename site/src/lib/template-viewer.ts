import { mediaUp } from "@codeatlasdev/ui";

// One file at a time. Without this script every file shows, one under the other.
const browser = document.querySelector<HTMLElement>(".src__browser");
if (browser) {
	const list = browser.querySelector("details")!;
	const links = [...list.querySelectorAll("a")];
	const panes = [...browser.querySelectorAll<HTMLElement>(".src__view > section")];
	const copy = browser.querySelector<HTMLElement>("[data-copy-from]")!;
	const wide = matchMedia(mediaUp("md"));
	const indexOf = (hash: string) =>
		panes.findIndex((pane) => `#${pane.id}` === decodeURIComponent(hash));
	const show = (index: number) => {
		panes.forEach((pane, i) => (pane.hidden = i !== index));
		for (const link of links) {
			const current = indexOf(link.hash) === index;
			if (current) link.setAttribute("aria-current", "true");
			else link.removeAttribute("aria-current");
			if (current) list.querySelector("summary span")!.textContent = link.textContent;
		}
		copy.dataset.copyFrom = panes[index].querySelector("code")!.id;
	};
	/** A shared address opens its file, with the list in view. */
	const open = () => {
		const index = indexOf(location.hash);
		if (index < 0) return;
		show(index);
		browser.scrollIntoView();
	};
	const fit = () => (list.open = wide.matches);
	browser.dataset.ready = "";
	fit();
	wide.addEventListener("change", fit);
	show(0);
	open();
	addEventListener("hashchange", open);
	list.addEventListener("click", (event) => {
		const link = (event.target as Element).closest("a");
		if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
		// The address changes and the page stays where it is.
		event.preventDefault();
		history.replaceState(null, "", link.hash);
		show(indexOf(link.hash));
		if (!wide.matches) {
			list.open = false;
			list.querySelector("summary")!.focus({ preventScroll: true });
		}
	});
}
