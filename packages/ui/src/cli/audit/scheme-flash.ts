// `scheme-flash` (#2820): in the dark scheme, no painted frame of the load, of a client navigation or of a switch from
// light to dark is light. No screencast: the page's own background and `color-scheme`, once per frame from before the
// first paint. A light picture or panel over a dark page is not judged.
import type { Finding } from "../../lib/testing/detectors.ts";
import type { AuditBrowserPage } from "./browser.ts";

/** The names `--detectors` takes that the audit runs itself. */
export const AUDIT_OPT_IN = ["scheme-flash"] as const;

interface Frame {
	t: number;
	light: boolean;
	step: string;
}

/** Register before `goto`. Self-contained. A frame with no background of its own shows the canvas of `color-scheme`. */
export function observeScheme(): void {
	const w = window as unknown as { __caScheme?: { frames: Frame[]; step: string } };
	if (w.__caScheme) return;
	const rec = (w.__caScheme = { frames: [] as Frame[], step: "load" });
	const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	const rgba = (css: string) => {
		if (!ctx) return [0, 0, 0, 0];
		ctx.clearRect(0, 0, 1, 1);
		ctx.fillStyle = css;
		ctx.fillRect(0, 0, 1, 1);
		return ctx.getImageData(0, 0, 1, 1).data;
	};
	const tick = (t: number) => {
		const root = document.documentElement;
		if (root) {
			const layers = [document.body, root]
				.filter(Boolean)
				.map((el) => rgba(getComputedStyle(el).backgroundColor));
			const paint = layers.find((c) => (c[3] ?? 0) > 127);
			const scheme = getComputedStyle(root).colorScheme;
			const darkCanvas =
				scheme.includes("dark") &&
				(!scheme.includes("light") || matchMedia("(prefers-color-scheme: dark)").matches);
			const light = paint
				? 0.2126 * (paint[0] ?? 0) + 0.7152 * (paint[1] ?? 0) + 0.0722 * (paint[2] ?? 0) > 150
				: !darkCanvas;
			rec.frames.push({ t, light, step: rec.step });
		}
		if (rec.frames.length < 2000) requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
}

/** Frames of one navigation by a link of the page's `nav`, then of light to dark. Self-contained. */
export async function walkSchemeInPage(): Promise<void> {
	const rec = (window as unknown as { __caScheme?: { step: string } }).__caScheme;
	if (!rec) return;
	const link = document.querySelector<HTMLAnchorElement>(
		'nav a[href^="/"]:not([target],[download],[aria-current])'
	);
	if (!link) return;
	rec.step = "navigation";
	link.click();
	await new Promise((done) => setTimeout(done, 600));
}

/** Names the frames from here on, then waits for some to be painted. Self-contained. */
export async function stepInPage(step: string): Promise<void> {
	const rec = (window as unknown as { __caScheme?: { step: string } }).__caScheme;
	if (rec) rec.step = step;
	await new Promise((done) => setTimeout(done, 300));
}

/** The frames painted after the first paint. Self-contained. */
export function readSchemeInPage(): Frame[] {
	const rec = (window as unknown as { __caScheme?: { frames: Frame[] } }).__caScheme;
	const paint = performance.getEntriesByName("first-paint")[0]?.startTime ?? 0;
	return (rec?.frames ?? []).filter((f) => f.t >= paint);
}

/** The first light frame of a theme that ends up dark; a theme that is light at rest is not judged. */
export function flashIn(frames: readonly Frame[]): Finding[] {
	if (frames.at(-1)?.light !== false) return [];
	const flash = frames.find((f) => f.light && f.step !== "light");
	return flash
		? [
				{
					detector: "scheme-flash",
					severity: "error",
					message: `a light frame ${Math.round(flash.t)} ms into the ${flash.step}, in the dark scheme`,
				},
			]
		: [];
}

/** Runs once the page was judged: it may leave the page it was on. */
export async function schemeFlash(page: AuditBrowserPage): Promise<Finding[]> {
	try {
		await page.evaluate(walkSchemeInPage);
		// The switch: the light half is left out of the judgement, the way back to dark is not.
		await page.evaluate(stepInPage, "light");
		await page.emulateMedia({ colorScheme: "light" });
		await page.evaluate(stepInPage, "light");
		await page.emulateMedia({ colorScheme: "dark" });
		await page.evaluate(stepInPage, "theme switch");
	} catch {
		// A link that loads a new document starts a new recording: what it saw of that load is judged.
	}
	return flashIn((await page.evaluate(readSchemeInPage)) as Frame[]);
}
