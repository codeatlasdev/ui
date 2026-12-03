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
import { explain, type RuleFinding } from "../rules/index.js";
import { DETECTORS, type DetectOptions, detect, type Finding } from "../testing/detectors.js";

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
const HOST = "ca-x-audit";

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

function locate(selector: string | undefined): Element | null {
	if (!selector) return null;
	try {
		return document.querySelector(selector);
	} catch {
		return null;
	}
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
	const errors = findings.filter((f) => f.severity === "error").length;
	const warns = findings.length - errors;
	const at = [
		where.viewport ? `${where.viewport.width}x${where.viewport.height}` : "",
		where.scheme ?? "",
	]
		.filter(Boolean)
		.join(", ");
	const head = `codeatlas-ui audit ${where.route}${at ? ` (${at})` : ""}: ${
		findings.length
			? `${errors} error${errors === 1 ? "" : "s"}, ${warns} warning${warns === 1 ? "" : "s"}`
			: "no findings"
	}`;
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

type Child = Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	props: Record<string, string> = {},
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
	for (const c of children) if (c) el.append(c);
	return el;
}

const CSS = `
:host{all:initial}
*{box-sizing:border-box;font:13px/1.4 ui-sans-serif,system-ui,sans-serif}
aside{position:fixed;right:12px;bottom:12px;z-index:2147483000;display:flex;flex-direction:column-reverse;align-items:flex-end;gap:8px;max-width:calc(100vw - 24px);color:#f4f4f5}
button{cursor:pointer;color:inherit;background:#2e2e35;border:1px solid #8b8b96;border-radius:8px;padding:6px 10px;min-height:32px}
button:hover{background:#3b3b44}
button:focus-visible{outline:2px solid #8ab4ff;outline-offset:2px}
.pill{background:#1b1b1f;border-radius:999px;padding:6px 14px;font-weight:600;box-shadow:0 2px 8px rgb(0 0 0 / .4)}
.pill[data-state=error]{border-color:#ff8a8a}
.pill[data-state=warn]{border-color:#ffd166}
.panel{width:min(480px,100%);max-height:min(70vh,560px);overflow:auto;background:#1b1b1f;border:1px solid #8b8b96;border-radius:12px;padding:12px;box-shadow:0 8px 24px rgb(0 0 0 / .5)}
.panel[hidden]{display:none}
@media (prefers-reduced-motion:no-preference){.panel{animation:ca-x-audit-in .12s ease-out}}
@keyframes ca-x-audit-in{from{opacity:0}to{opacity:1}}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
h2{margin:0;font-size:14px;font-weight:700}
.actions{display:flex;gap:6px;flex-wrap:wrap}
.status{margin:6px 0 0;color:#b9b9c3;min-height:1.4em}
ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
li{border:1px solid #55555f;border-radius:8px;padding:8px}
li:hover,li:focus-within{border-color:#8ab4ff}
.row{width:100%;text-align:left;background:none;border:0;padding:0;min-height:24px;display:block}
.sev{font-weight:700;text-transform:uppercase;font-size:11px;margin-right:6px}
.sev[data-s=error]{color:#ff8a8a}
.sev[data-s=warn]{color:#ffd166}
code{font-family:ui-monospace,monospace;font-size:12px;color:#c4d4ff;word-break:break-all}
dl{margin:6px 0 0;display:grid;grid-template-columns:auto 1fr;gap:2px 8px;color:#d4d4da}
dt{color:#b9b9c3}
dd{margin:0}
.outline{position:fixed;z-index:2147482999;pointer-events:none;outline:2px solid #ff3b6b;outline-offset:2px;box-shadow:0 0 0 4px rgb(255 255 255 / .85)}
.outline[hidden]{display:none}
`;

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
			try {
				const raw = await detect(win, { only: DEFAULT_DETECTORS, ...opts });
				// `detect` scrolls to the top to measure; put the page back where the person was.
				win.scrollTo({ left: x, top: y, behavior: "instant" });
				current = raw.map(toAuditFinding);
			} finally {
				running = null;
			}
			ranOnce = true;
			for (const fn of subs) fn(current);
			render();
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
			const field = h("textarea", { "aria-hidden": "true", tabindex: "-1" });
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

	// ── the overlay ──────────────────────────────────────────────────────────────────────────────────
	const host = doc.createElement(HOST);
	const shadow = host.attachShadow({ mode: "open" });
	const pill = h("button", {
		type: "button",
		class: "pill",
		"aria-expanded": "false",
		"aria-controls": "panel",
	});
	const title = h("h2");
	const status = h("p", { class: "status", role: "status" });
	const list = h("ul");
	const runBtn = h("button", { type: "button" }, "Run again");
	const copyBtn = h("button", { type: "button" }, "Copy for the agent");
	const closeBtn = h("button", { type: "button", "aria-label": "Close the audit panel" }, "Close");
	const panel = h(
		"section",
		{ id: "panel", class: "panel", "aria-label": "Audit findings", hidden: "" },
		h("header", {}, title, h("div", { class: "actions" }, runBtn, copyBtn, closeBtn)),
		status,
		list
	);
	const outline = h("div", { class: "outline", "aria-hidden": "true", hidden: "" });
	shadow.append(
		h("style", {}, CSS),
		h("aside", { "aria-label": "UI audit (dev only)" }, pill, panel),
		outline
	);

	function show(f: AuditFinding) {
		// The element when it is still there; else the rect of the finding (document coordinates).
		const r =
			locate(f.selector)?.getBoundingClientRect() ??
			(f.rect && {
				left: (f.rect.x ?? 0) - win.scrollX,
				top: (f.rect.y ?? 0) - win.scrollY,
				width: f.rect.width ?? 0,
				height: f.rect.height ?? 0,
			});
		if (!r || (!r.width && !r.height)) return;
		Object.assign(outline.style, {
			left: `${r.left}px`,
			top: `${r.top}px`,
			width: `${r.width}px`,
			height: `${r.height}px`,
		});
		outline.hidden = false;
	}
	const hide = () => {
		outline.hidden = true;
	};

	function setOpen(open: boolean) {
		panel.hidden = !open;
		pill.setAttribute("aria-expanded", String(open));
		if (!open) hide();
	}

	function render() {
		const errors = current.filter((f) => f.severity === "error").length;
		const warns = current.length - errors;
		pill.textContent = !ranOnce
			? "UI audit"
			: current.length
				? `UI audit: ${errors} error${errors === 1 ? "" : "s"}, ${warns} warning${warns === 1 ? "" : "s"}`
				: "UI audit: no findings";
		pill.dataset.state = errors ? "error" : warns ? "warn" : "ok";
		title.textContent = `Audit of ${win.location.pathname}`;
		list.replaceChildren(
			...current.map((f) => {
				const row = h(
					"button",
					{ type: "button", class: "row", title: "Scroll to the element" },
					h("span", { class: "sev", "data-s": f.severity }, f.severity),
					h("strong", {}, f.rule),
					` ${f.measured}`
				);
				row.addEventListener("click", () => {
					locate(f.selector)?.scrollIntoView({
						block: "center",
						behavior: win.matchMedia("(prefers-reduced-motion: reduce)").matches
							? "instant"
							: "smooth",
					});
				});
				const dl = h("dl");
				for (const [k, v] of [
					["Check", f.check],
					["Why", f.why],
					["Fix", f.fix],
				] as const)
					if (v) dl.append(h("dt", {}, k), h("dd", {}, v));
				if (f.source)
					dl.append(
						h("dt", {}, "Source"),
						h("dd", {}, h("code", {}, `${f.source.file}:${f.source.line}:${f.source.column}`))
					);
				else if (f.selector)
					dl.append(h("dt", {}, "Element"), h("dd", {}, h("code", {}, f.selector)));
				const li = h("li", {}, row, dl);
				li.addEventListener("mouseenter", () => show(f));
				li.addEventListener("focusin", () => show(f));
				li.addEventListener("mouseleave", hide);
				li.addEventListener("focusout", hide);
				return li;
			})
		);
	}

	pill.addEventListener("click", () => setOpen(panel.hidden === true));
	closeBtn.addEventListener("click", () => {
		setOpen(false);
		pill.focus();
	});
	panel.addEventListener("keydown", (e) => {
		if (e.key !== "Escape") return;
		setOpen(false);
		pill.focus();
	});
	runBtn.addEventListener("click", () => {
		status.textContent = "Running…";
		run()
			.then((f) => {
				status.textContent = `Done: ${f.length} finding${f.length === 1 ? "" : "s"}.`;
			})
			.catch((e: unknown) => {
				status.textContent = `The run failed: ${e instanceof Error ? e.message : String(e)}`;
			});
	});
	copyBtn.addEventListener("click", () => {
		copy()
			.then(() => {
				status.textContent = "Copied.";
			})
			.catch(() => {
				status.textContent = "Could not copy.";
			});
	});
	render();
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
	if (!nested) doc.documentElement.append(host);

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
