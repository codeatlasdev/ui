// Development only (#3079): an embedded AppSettings that leaves the scrolling to a host that does not scroll has
// everything under the fold out of reach. Loaded on its own, so a production build carries none of it.
import { devWarn } from "../../utils/dev-warn.js";

/** The first box above `node` that scrolls ends the search; one that clips and is shorter than the page cuts it. */
function cut(node: HTMLElement): boolean {
	const end = node.getBoundingClientRect().top + node.scrollHeight;
	for (let box = node.parentElement; box; box = box.parentElement) {
		const { overflowY } = getComputedStyle(box);
		if (/auto|scroll/.test(overflowY)) return false;
		if (/hidden|clip/.test(overflowY) && end > box.getBoundingClientRect().bottom + 1) return true;
	}
	return false;
}

let last: Promise<void> = Promise.resolve();
/** The last look taken: a test waits for it. */
export const looked = () => last;

/** Looks once the frame is laid out, and again when the box or what it holds changes. */
export function watch(node: HTMLElement): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const look = () => {
		clearTimeout(timer);
		last = new Promise((done) => {
			timer = setTimeout(() => {
				if (node.isConnected && cut(node))
					devWarn(
						"app-settings-cut",
						'<AppSettings embedded> is taller than its host, which clips it, and nothing between them scrolls: what is under the fold cannot be reached. Pass scroll="self", or let the host scroll.'
					);
				done();
			});
		});
	};
	const sizes = new ResizeObserver(look);
	sizes.observe(node);
	const content = new MutationObserver(look);
	content.observe(node, { childList: true, subtree: true });
	look();
	return () => {
		clearTimeout(timer);
		sizes.disconnect();
		content.disconnect();
	};
}
