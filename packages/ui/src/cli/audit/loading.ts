// What a screen that never finishes looks like (#2818): `stuck-loading`, a placeholder still there after its requests,
// and `request-loop`, one request asked again and again.
import type { Finding } from "../../lib/testing/detectors.ts";
import type { AuditBrowserPage } from "./browser.ts";

/** The ids measured here, by the audit alone. */
export const CLI_DETECTORS = ["stuck-loading", "request-loop", "scheme-flash"] as const;

/** How long a placeholder may outlive the last load. */
export const STUCK_MS = 5000;
const LOOP_MS = 5000;
const LOOP_TIMES = 5;

/**
 * Waits, up to `ms`, for every skeleton, spinner and busy region to go; what is left is the finding. A page with
 * none answers at once. Self-contained: it runs in the page.
 */
export async function stuckLoadingInPage(ms: number): Promise<Finding[]> {
	const PLACEHOLDER = ".ca-skeleton,.ca-spinner,[aria-busy=true]";
	const left = () =>
		[...document.querySelectorAll(PLACEHOLDER)].filter((el) => {
			const r = el.getBoundingClientRect();
			return (
				r.width > 0 &&
				r.height > 0 &&
				getComputedStyle(el).visibility !== "hidden" &&
				!el.closest("button,[data-ca-audit-ignore^=stuck-loading]")
			);
		});
	const end = performance.now() + ms;
	while (left().length && performance.now() < end) await new Promise((r) => setTimeout(r, 200));
	const [first, ...more] = left();
	if (!first) return [];
	const sel = (window as unknown as { __caSel?: (e: Element) => string }).__caSel;
	const r = first.getBoundingClientRect();
	const what = first.matches(".ca-spinner")
		? "a spinner"
		: first.matches(".ca-skeleton")
			? "a skeleton"
			: "a busy region";
	return [
		{
			detector: "stuck-loading",
			severity: "error",
			message: `${what}${more.length ? ` and ${more.length} more` : ""} still on the screen ${ms / 1000} s after the page loaded`,
			selector: sel?.(first) ?? first.tagName.toLowerCase(),
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
		},
	];
}

interface Watched {
	on(event: "request", handler: (request: { method(): string; url(): string }) => void): unknown;
}

/** Counts the app's own requests from before `goto`; `findings()` names those asked more than 5 times in 5 s. */
export function observeRepeats(
	page: Watched,
	{ origin, allow = [] }: { origin: string; allow?: readonly (string | RegExp)[] },
	now: () => number = Date.now
) {
	const times = new Map<string, number[]>();
	const loops = new Map<string, number>();
	page.on("request", (request) => {
		const url = request.url();
		if (!url.startsWith(`${origin}/`)) return;
		const key = `${request.method()} ${url}`;
		const at = now();
		const recent = [...(times.get(key) ?? []).filter((t) => at - t < LOOP_MS), at];
		times.set(key, recent);
		if (recent.length > LOOP_TIMES) loops.set(key, Math.max(loops.get(key) ?? 0, recent.length));
	});
	return {
		findings: (): Finding[] =>
			[...loops]
				.map(([key, n]) => ({
					detector: "request-loop",
					severity: "error" as const,
					message: `${key} asked ${n} times in ${LOOP_MS / 1000} s`,
				}))
				.filter(
					(f) =>
						!allow.some((a) => (typeof a === "string" ? f.message.includes(a) : a.test(f.message)))
				),
	};
}

/** Both, once the page was judged: what stayed loading and what was asked in a loop. */
export const unfinished = async (
	page: AuditBrowserPage,
	repeats: ReturnType<typeof observeRepeats>
): Promise<Finding[]> => [
	...((await page.evaluate(stuckLoadingInPage, STUCK_MS)) as Finding[]),
	...repeats.findings(),
];
