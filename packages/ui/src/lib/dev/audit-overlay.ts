/**
 * The overlay of the dev audit client (#1584, #1731): a pill that opens a panel of findings, in a shadow root of a
 * `ca-x-audit` element. `audit-client.ts` owns the runs and the API; this file only draws them.
 */
import type { RuleFinding } from "../rules/index.js";
import { cornerSwitch, findingItem, h, plural, verdict } from "./audit-parts.js";
import { AUDIT_CSS } from "./audit-styles.js";

/** What the overlay draws after a run. */
export interface OverlayState {
	findings: readonly RuleFinding[];
	/** `false` until the first run ends: the pill says "UI audit" and no verdict. */
	ranOnce: boolean;
	/** How many detectors the last run used: a clean page says what it passed. */
	checks: number;
	/** How many findings the markup excuses (`data-ca-audit-ignore`). */
	ignored: number;
	/** When the last run ended, as the person's clock shows it. */
	ranAt: string;
	where: { route: string; viewport: { width: number; height: number }; scheme: string };
}

/**
 * Builds the overlay in `win` and attaches it to `<html>` unless `attach` is false (a frame inside a page that
 * already shows the audit). Never `<body>`: the detectors read the body, so the overlay is never a finding.
 */
export function mountOverlay(
	win: Window,
	actions: { run(): Promise<readonly RuleFinding[]>; copy(): Promise<string> },
	attach: boolean
) {
	const doc = win.document;
	const host = doc.createElement("ca-x-audit");
	const shadow = host.attachShadow({ mode: "open" });
	const mark = h("span", { class: "mark", "aria-hidden": "true" });
	const label = h("span", { class: "label" });
	const pill = h(
		"button",
		{ type: "button", class: "pill", "aria-expanded": "false", "aria-controls": "panel" },
		mark,
		label
	);
	const meta = h("p", { class: "meta" });
	const status = h("p", { class: "status", role: "status" });
	const list = h("ul");
	const heading = h("h2");
	const emptyText = h("span");
	const empty = h(
		"p",
		{ class: "empty", hidden: "" },
		h("span", { class: "seal", "aria-hidden": "true" }, "\u2713"),
		h("span", {}, h("strong", {}, "No findings"), emptyText)
	);
	const button = (text: string, props: Record<string, string> = {}) =>
		h("button", { type: "button", ...props }, text);
	const runBtn = button("Run again");
	const copyBtn = button("Copy for the agent");
	const closeBtn = button("Close", { "aria-label": "Close the audit panel" });
	const aside = h("aside", { "aria-label": "UI audit (dev only)" });
	const sideBtn = cornerSwitch(win, aside);
	const panel = h(
		"section",
		{ id: "panel", class: "panel", "aria-label": "Audit findings", hidden: "" },
		h("header", {}, h("div", {}, heading, meta), closeBtn),
		empty,
		list,
		h("div", { class: "actions" }, runBtn, copyBtn, sideBtn),
		status
	);
	const outline = h("div", { class: "outline", "aria-hidden": "true", hidden: "" });
	aside.append(pill, panel);
	shadow.append(h("style", {}, AUDIT_CSS), aside, outline);

	function setOpen(open: boolean) {
		panel.hidden = !open;
		pill.setAttribute("aria-expanded", String(open));
		if (!open) outline.hidden = true;
	}
	pill.addEventListener("click", () => setOpen(panel.hidden === true));
	const close = () => {
		setOpen(false);
		pill.focus();
	};
	closeBtn.addEventListener("click", close);
	panel.addEventListener("keydown", (e) => {
		if (e.key === "Escape") close();
	});
	// Each promise settles to the sentence the status line says.
	const say = (said: Promise<string>) => {
		// A failed run says why instead of leaving the last sentence (and an unhandled rejection).
		said.then(
			(t) => {
				status.textContent = t;
			},
			(e: unknown) => {
				status.textContent = e instanceof Error ? e.message : String(e);
			}
		);
	};
	runBtn.addEventListener("click", () => {
		status.textContent = "Running…";
		say(
			actions.run().then(
				(f) => `Done: ${plural(f.length, "finding")}.`,
				(e: unknown) => `The run failed: ${e instanceof Error ? e.message : String(e)}`
			)
		);
	});
	copyBtn.addEventListener("click", () =>
		say(
			actions.copy().then(
				() => "Copied.",
				() => "Could not copy."
			)
		)
	);
	if (attach) doc.documentElement.append(host);

	return {
		render({ findings, ranOnce, checks, ignored, ranAt, where: w }: OverlayState) {
			const errors = findings.filter((f) => f.severity === "error").length;
			const warns = findings.length - errors;
			label.textContent = ranOnce ? `UI audit: ${verdict(findings)}` : "UI audit";
			mark.dataset.count = String(findings.length);
			pill.dataset.state = !ranOnce ? "idle" : errors ? "error" : warns ? "warn" : "ok";
			meta.textContent = `${w.route} · ${w.viewport.width} × ${w.viewport.height} · ${w.scheme}${ranAt ? ` · ${ranAt}` : ""}${ignored ? ` · ${ignored} excused in the markup` : ""}`;
			heading.textContent = label.textContent;
			empty.hidden = !ranOnce || findings.length > 0;
			emptyText.textContent = `${checks} checks passed. Runs again on every change.`;
			list.replaceChildren(...findings.map((f) => findingItem(win, outline, f)));
		},
		/** A run is in progress: the mark spins. */
		busy(on: boolean) {
			pill.toggleAttribute("data-busy", on);
		},
	};
}
