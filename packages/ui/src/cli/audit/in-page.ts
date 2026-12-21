// In the page: serialised by Playwright, so each function is self-contained. Their names are what a test fake answers to.

interface ScrollArg {
	maxSteps: number;
	deadline: number;
}

/** Walks the document down to its end, so lazy content, `client:visible` islands and sticky bars have been seen. */
export async function scrollThrough({
	maxSteps,
	deadline,
}: ScrollArg): Promise<{ steps: number; capped: boolean }> {
	const t0 = performance.now();
	const el = document.scrollingElement ?? document.documentElement;
	let steps = 0;
	while (steps < maxSteps && performance.now() - t0 < deadline) {
		if (steps > 0 && Math.ceil(scrollY + innerHeight) >= el.scrollHeight - 1)
			return { steps, capped: false };
		window.scrollBy(0, Math.max(100, innerHeight * 0.9));
		await new Promise<void>((r) => setTimeout(r, 40));
		steps++;
	}
	return { steps, capped: Math.ceil(scrollY + innerHeight) < el.scrollHeight - 1 };
}

/** The document, and the largest inner scroller (an app shell whose `main` scrolls), to the top or to the end. */
export function scrollTo(where: "top" | "end"): void {
	const to = (el: Element) => {
		el.scrollTop = where === "top" ? 0 : el.scrollHeight;
	};
	let best: Element | null = null;
	let area = 0;
	for (const el of document.body.querySelectorAll("*")) {
		if (el.scrollHeight <= el.clientHeight + 1 || el.clientHeight < innerHeight * 0.4) continue;
		const oy = getComputedStyle(el).overflowY;
		if (oy !== "auto" && oy !== "scroll") continue;
		const a = el.clientHeight * el.clientWidth;
		if (a > area) {
			area = a;
			best = el;
		}
	}
	if (best) to(best);
	window.scrollTo(0, where === "top" ? 0 : document.documentElement.scrollHeight);
}

interface SettleArg {
	deadline: number;
}

/**
 * Waits, up to `deadline`, until the page is done: loaded, fonts ready, no island waiting to hydrate, nothing
 * `aria-busy`, and the page height unchanged for a few frames. Never forever: what is still pending at the
 * deadline is returned, not thrown. Svelte and Kit set no hydration flag, so what the app shows busy is the signal.
 */
export async function settle({ deadline }: SettleArg): Promise<string[]> {
	const t0 = performance.now();
	const rendered = (el: HTMLElement) =>
		!el.closest("details:not([open])") &&
		(el.getAttribute("client") !== "visible" ||
			(el.firstElementChild ?? el).getClientRects().length > 0);
	const pending = () => {
		const out: string[] = [];
		if (document.readyState !== "complete") out.push("the document is still loading");
		const islands = [...document.querySelectorAll<HTMLElement>("astro-island[ssr]")].filter(
			rendered
		);
		if (islands.length) out.push(`${islands.length} island(s) not hydrated`);
		const busy = document.querySelectorAll('[aria-busy="true"]').length;
		if (busy) out.push(`${busy} region(s) still aria-busy`);
		return out;
	};
	const left = () => Math.max(0, deadline - (performance.now() - t0));
	await Promise.race([document.fonts.ready, new Promise<void>((r) => setTimeout(r, left()))]);
	let height = -1;
	let still = 0;
	for (;;) {
		const now = document.documentElement.scrollHeight;
		still = now === height ? still + 1 : 0;
		height = now;
		const p = pending();
		if (p.length === 0 && still >= 3) return [];
		if (performance.now() - t0 > deadline)
			return p.length ? p : still < 3 ? ["the page height kept changing"] : [];
		await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 30)));
	}
}

/** True when the page shows nothing: no text and no media or control. */
export function isBlank(): boolean {
	const b = document.body;
	if (!b) return true;
	return (
		// oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- the RENDERED text is the question: textContent would count a script or a hidden node
		(b.innerText ?? "").trim() === "" &&
		!b.querySelector("img,svg,canvas,video,iframe,input,select,textarea,button,[role=img]")
	);
}
