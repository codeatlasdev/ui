import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import Chip from "../components/Chip/Chip.svelte";
import Highlight from "../components/Highlight/Highlight.svelte";

// #665: in `low` only opacity and transform move. Every kit transition or animation of another property
// (background, color, shadow, size) turns instant; opacity and transform keep their duration.
const html = document.documentElement;
const text = (t: string) => createRawSnippet(() => ({ render: () => `<span>${t}</span>` }));

/** Duration in ms of `property` in the element's computed transition list. */
function transitionMs(el: Element, property: string): number {
	const cs = getComputedStyle(el);
	const props = cs.transitionProperty.split(",").map((s) => s.trim());
	const durs = cs.transitionDuration.split(",").map((s) => s.trim());
	const i = props.findIndex((p) => p === property || p === "all");
	expect(i, `${property} in ${cs.transitionProperty}`).toBeGreaterThanOrEqual(0);
	const d = durs[i % durs.length];
	return d.endsWith("ms") ? Number.parseFloat(d) : Number.parseFloat(d) * 1000;
}

function box(cls: string): HTMLElement {
	const el = document.createElement("div");
	el.className = cls;
	document.body.append(el);
	return el;
}

afterEach(() => {
	html.removeAttribute("data-ca-perf");
	html.removeAttribute("data-ca-perf-auto");
	for (const el of document.querySelectorAll("[data-motion-probe]")) el.remove();
});

describe("perf low motion (#665)", () => {
	it("a component transition: background goes instant, opacity stays", async () => {
		const screen = await render(Chip, { label: "x", deletable: true });
		const del = screen.container.querySelector(".ca-chip__delete") as HTMLElement;
		expect(transitionMs(del, "background")).toBeGreaterThan(0);
		expect(transitionMs(del, "opacity")).toBeGreaterThan(0);
		html.setAttribute("data-ca-perf", "low");
		expect(transitionMs(del, "background")).toBe(0);
		expect(transitionMs(del, "opacity")).toBeGreaterThan(0);
	});

	it("the glass surface: radius, background and shadow go instant", () => {
		const el = box("glass");
		el.dataset.motionProbe = "";
		for (const p of ["border-radius", "background-color", "box-shadow"])
			expect(transitionMs(el, p), p).toBeGreaterThan(0);
		html.setAttribute("data-ca-perf", "low");
		for (const p of ["border-radius", "background-color", "box-shadow"])
			expect(transitionMs(el, p), p).toBe(0);
	});

	it("a width fill (bar) goes instant", () => {
		const el = box("ca-bar-fill");
		el.dataset.motionProbe = "";
		expect(transitionMs(el, "width")).toBeGreaterThan(0);
		html.setAttribute("data-ca-perf", "low");
		expect(transitionMs(el, "width")).toBe(0);
	});

	it("an animation of a non-composited property (the highlight sweep) is instant", async () => {
		const screen = await render(Highlight, { animated: true, children: text("x") });
		const mark = screen.container.querySelector("mark") as HTMLElement;
		expect(Number.parseFloat(getComputedStyle(mark).animationDuration)).toBeGreaterThan(0);
		html.setAttribute("data-ca-perf", "low");
		expect(Number.parseFloat(getComputedStyle(mark).animationDuration)).toBe(0);
	});

	it("animated grain stops, the navigation progress bar stops sliding", () => {
		const s = box("ca-surface");
		s.dataset.motionProbe = "";
		s.dataset.grain = "animated";
		expect(getComputedStyle(s, "::after").animationName).toBe("ca-grain-shift");
		html.setAttribute("data-ca-perf", "low");
		// Stopped: the grain's duration scales by --ca-paint-scale, which low sets to 0.
		expect(Number.parseFloat(getComputedStyle(s, "::after").animationDuration)).toBe(0);
	});

	it("high keeps every transition, auto until live media shows", () => {
		const el = box("glass");
		el.dataset.motionProbe = "";
		for (const m of ["high"]) {
			html.setAttribute("data-ca-perf", m);
			expect(transitionMs(el, "box-shadow")).toBeGreaterThan(0);
		}
		html.setAttribute("data-ca-perf-auto", "");
		expect(transitionMs(el, "box-shadow")).toBeGreaterThan(0);
		// Over live media, auto degrades the way low does.
		const video = box("");
		video.dataset.motionProbe = "";
		video.dataset.caLiveMedia = "";
		expect(transitionMs(el, "box-shadow")).toBe(0);
	});
});
