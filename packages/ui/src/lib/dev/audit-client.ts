/**
 * The dev audit client (#1584): what `caThemePlugin` (and `caUI`) inject in `vite dev`, and nothing else
 * ever imports. It runs `detect` of `@codeatlasdev/ui/testing/detectors` in the page, after load and after the
 * DOM settles, and
 *
 * - exposes `window.__caAudit = { run, findings, subscribe, copy }`;
 * - shows a pill (the count) that opens a panel: each finding with the registry's check, why and fix, its
 *   `file:line` (from `__svelte_meta`) and the element outlined on hover or focus;
 * - POSTs the findings of the route to `/__ca/audit`, which the dev server keeps, so an agent reads them with a
 *   GET and no browser.
 *
 * The panel lives in a shadow root of a `ca-x-audit` element that is a child of `<html>`, not of `<body>`:
 * the detectors read `document.body`, so the overlay never shows up as a finding and its styles never reach
 * the app. It is never imported by the package's barrels, so a production build has none of these bytes.
 *
 * `focus-after-tap` is off by default (it activates controls: on a page you are working on that would press
 * "Delete") and so is `cls` (it needs a recorder registered before the load; `detect(page)` in a test has it).
 */
import { explain, type RuleFinding } from "../rules/explain.js";
import { DETECTORS, type DetectOptions, detect, type Finding } from "../testing/detectors.js";
import { mountOverlay } from "./audit-overlay.js";
import { locate, verdict } from "./audit-parts.js";

/** The finding of the overlay: the registry's check, why and fix with what was measured, and where it is written. */
export type AuditFinding = RuleFinding;

/** `window.__caAudit`. */
export interface CaAudit {
	/** Runs the detectors now (the ones of {@link DEFAULT_DETECTORS}, unless `opts.only` says otherwise) and resolves with the findings. A run in progress is joined, not repeated. */
	run(opts?: DetectOptions): Promise<AuditFinding[]>;
	/** The findings of the last run, errors first. */
	findings(): AuditFinding[];
	/** `fn` gets the findings after every run; returns the function that stops it. */
	subscribe(fn: (findings: AuditFinding[]) => void): () => void;
	/** Puts {@link formatAudit} of the last run on the clipboard and resolves with the text. */
	copy(): Promise<string>;
}

/** The detectors a run uses by default: all but the ones that act on the page (`focus-after-tap`) or need a recorder from before the load (`cls`). */
export const DEFAULT_DETECTORS: readonly string[] = DETECTORS.filter(
	(d) => d !== "focus-after-tap" && d !== "cls"
);

/** Where the dev server keeps the findings. */
export const AUDIT_ENDPOINT = "/__ca/audit";

const DEBOUNCE_MS = 800;

type Meta = {
	loc?: { file: string; line: number; column: number };
	parent?: Stack | null;
};
type Stack = {
	type: string;
	file: string;
	line: number;
	column: number;
	componentTag?: string;
	parent?: Stack | null;
};

/**
 * Where an element is written: its `__svelte_meta` (Svelte 5 dev builds). For a `ca-*` element that is the call of
 * the component in the app's markup (the nearest one in the dev stack), not the library's own file.
 */
function sourceOf(el: Element): AuditFinding["source"] {
	if (!("__svelte_meta" in el)) return undefined;
	// Svelte's dev runtime writes this property; its shape is private to Svelte, so it is read as `Meta`.
	const m = el.__svelte_meta as Meta | undefined;
	if (!m?.loc) return undefined;
	let at: { file: string; line: number; column: number } = m.loc;
	if (el.tagName.startsWith("CA-") || [...el.classList].some((c) => c.startsWith("ca-"))) {
		const own = m.loc.file
			.split("/")
			.pop()
			?.replace(/\.svelte$/, "");
		let first: Stack | undefined;
		let hit: Stack | undefined;
		for (let p = m.parent; p && !hit; p = p.parent) {
			if (p.type !== "component") continue;
			first ??= p;
			if (p.componentTag === own) hit = p;
		}
		const call = hit ?? first;
		if (call) at = call;
	}
	return { file: at.file, line: at.line, column: at.column + 1 };
}

/** A detector's finding with the registry's prose and, when the element is found, where it is written. */
function toAuditFinding(f: Finding): AuditFinding {
	let out: AuditFinding;
	try {
		out = explain(f);
	} catch {
		out = {
			rule: f.rule ?? f.detector,
			severity: f.severity,
			check: "",
			why: "",
			fix: "",
			measured: f.message,
			message: f.message,
			...(f.selector ? { selector: f.selector } : {}),
			...(f.rect ? { rect: f.rect } : {}),
		};
	}
	if (!out.source) {
		const el = locate(out.selector);
		const source = el ? sourceOf(el) : undefined;
		if (source) out.source = source;
	}
	return out;
}

/**
 * The compact text block of "copy for the agent": the route, the viewport and, per finding, the rule, where it
 * is, what was measured and the fix.
 */
export function formatAudit(
	findings: readonly AuditFinding[],
	where: { route: string; viewport?: { width: number; height: number }; scheme?: string } = {
		route: "/",
	}
): string {
	const at = [
		where.viewport ? `${where.viewport.width}x${where.viewport.height}` : "",
		where.scheme ?? "",
	]
		.filter(Boolean)
		.join(", ");
	const head = `codeatlas-ui audit ${where.route}${at ? ` (${at})` : ""}: ${verdict(findings)}`;
	const lines = findings.map((f, i) => {
		const place = f.source ? `${f.source.file}:${f.source.line}:${f.source.column}` : f.selector;
		return [
			`${i + 1}. [${f.severity}] ${f.rule}${place ? ` at ${place}` : ""}`,
			`   found: ${f.measured}`,
			...(f.fix ? [`   fix: ${f.fix}`] : []),
		].join("\n");
	});
	return [head, ...lines].join("\n");
}

/**
 * Installs `window.__caAudit` and the overlay (once: a second call returns the first). The module that
 * `caThemePlugin` serves calls it with no argument; a test passes the window it works in.
 */
export function installAudit(win: Window & typeof globalThis = window): CaAudit {
	const existing: CaAudit | undefined = Reflect.get(win, "__caAudit");
	if (existing) return existing;
	const doc = win.document;

	let current: AuditFinding[] = [];
	const subs = new Set<(f: AuditFinding[]) => void>();
	let running: Promise<AuditFinding[]> | null = null;
	let lastBody = "";
	let ranOnce = false;
	/** How many detectors the last run used, and when it finished: the panel says what a clean page passed. */
	let checks = DEFAULT_DETECTORS.length;
	let ranAt = "";

	const where = () => ({
		route: win.location.pathname,
		viewport: { width: win.innerWidth, height: win.innerHeight },
		scheme: doc.documentElement.classList.contains("dark") ? "dark" : "light",
	});

	function post() {
		const body = JSON.stringify({ ...where(), findings: current });
		if (body === lastBody) return;
		lastBody = body;
		win
			.fetch(AUDIT_ENDPOINT, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body,
			})
			.catch(() => {});
	}

	function run(opts: DetectOptions = {}): Promise<AuditFinding[]> {
		if (running) return running;
		const job = (async () => {
			const x = win.scrollX;
			const y = win.scrollY;
			overlay.busy(true);
			try {
				const raw = await detect(win, { only: DEFAULT_DETECTORS, ...opts });
				// `detect` scrolls to the top to measure; put the page back where the person was.
				win.scrollTo({ left: x, top: y, behavior: "instant" });
				current = raw.map(toAuditFinding);
			} finally {
				running = null;
				overlay.busy(false);
			}
			ranOnce = true;
			checks = (opts.only ?? DEFAULT_DETECTORS).length;
			ranAt = new Date().toLocaleTimeString([], { timeStyle: "short" });
			for (const fn of subs) fn(current);
			draw();
			post();
			return current;
		})();
		running = job;
		return job;
	}

	async function copy(): Promise<string> {
		const text = formatAudit(current, where());
		try {
			await win.navigator.clipboard.writeText(text);
		} catch {
			// No clipboard permission (an insecure origin, a focused devtools): the old way, through a field.
			const field = doc.createElement("textarea");
			field.setAttribute("aria-hidden", "true");
			field.tabIndex = -1;
			field.value = text;
			field.style.cssText = "position:fixed;opacity:0";
			doc.body.append(field);
			field.select();
			doc.execCommand("copy");
			field.remove();
		}
		return text;
	}

	const api: CaAudit = {
		run,
		findings: () => current,
		subscribe(fn) {
			subs.add(fn);
			return () => {
				subs.delete(fn);
			};
		},
		copy,
	};
	Reflect.set(win, "__caAudit", api);

	// A frame inside a page that already shows the audit (a phone demo, a gallery thumbnail) keeps its API
	// and its reports but draws no pill: the pill would sit over the parent's demo, and the parent's own
	// pill is the one a person reads. A cross-origin parent throws on access: then the frame is a page.
	const nested = (() => {
		try {
			return win.parent !== win && Reflect.get(win.parent, "__caAudit") !== undefined;
		} catch {
			return false;
		}
	})();
	const overlay = mountOverlay(win, { run, copy }, !nested);
	const draw = () => overlay.render({ findings: current, ranOnce, checks, ranAt, where: where() });
	draw();

	// ── when to run ──────────────────────────────────────────────────────────────────────────────────
	let timer: number | undefined;
	const schedule = (ms: number) => {
		win.clearTimeout(timer);
		timer = win.setTimeout(() => {
			const go = () => {
				run().catch((e: unknown) => console.warn("[codeatlasdev/ui] audit failed:", e));
			};
			if ("requestIdleCallback" in win) win.requestIdleCallback(go, { timeout: 2000 });
			else go();
		}, ms);
	};
	// Text and nodes only: the overlay is in a shadow root (not observed), and style or class changes of an
	// animated page would keep this running.
	new win.MutationObserver(() => schedule(DEBOUNCE_MS)).observe(doc.body, {
		childList: true,
		subtree: true,
		characterData: true,
	});
	if (doc.readyState === "complete") schedule(300);
	else win.addEventListener("load", () => schedule(300), { once: true });

	return api;
}
