import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import { chartTooltip } from "../charts/theme.js";
import Harness from "../theme/SurfaceMigration.test.svelte";
import materialsCss from "./materials.css?raw";
import surfaceCss from "./surface.css?raw";

// #665: `data-ca-perf="low"` on <html> drops every backdrop-filter of the kit, whatever the style. The
// probe mounts every component that blurs (the surface-migration harness), one element per blur role and
// per plain-class rule that declares a backdrop-filter (read from the stylesheets, so a new one is covered
// without editing this file), every Surface material and tier, and a modal scrim; then reads the computed
// filter of each element and of its ::before (the blur layer) and ::after.

const html = document.documentElement;

/** Values of `[data-ca-blur="…"]` / `[data-ca-blur-layer="…"]` in surface.css. */
const ROLES = [
	...new Set([...surfaceCss.matchAll(/data-ca-blur(?:-layer)?="([\w-]+)"/g)].map((m) => m[1])),
];

/** Plain `.class` selectors of every rule that declares a backdrop-filter. */
const CLASSES = [
	...`${materialsCss}\n${surfaceCss}`
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.matchAll(/([^{}]+)\{([^{}]*)\}/g),
]
	.filter((m) => /(^|[\s;])backdrop-filter\s*:/.test(m[2]))
	.flatMap((m) => m[1].split(","))
	.map((s) => s.trim())
	.filter((s) => /^\.[\w-]+$/.test(s))
	.map((s) => s.slice(1));

function mountProbes(): HTMLElement {
	const box = document.createElement("div");
	box.dataset.perfProbe = "";
	const add = (attrs: Record<string, string>, cls = "") => {
		const el = document.createElement("div");
		el.className = cls;
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
		el.style.position = "relative";
		box.append(el);
	};
	for (const r of ROLES) {
		add({ "data-ca-blur": r });
		add({ "data-ca-blur-layer": r });
	}
	for (const c of CLASSES) add({}, c);
	for (const m of ["auto", "frosted", "glass", "liquid"])
		for (const e of ["0", "1", "2", "3", "4", "5"])
			add({ "data-material": m, "data-elevation": e }, "ca-surface");
	document.body.append(box);
	const dlg = document.createElement("dialog");
	dlg.className = "ca-overlay";
	dlg.dataset.perfProbe = "";
	document.body.append(dlg);
	dlg.showModal();
	return box;
}

/** Every element (or pseudo-element) under the page that still paints a backdrop-filter. */
function blurred(): string[] {
	const out: string[] = [];
	for (const el of document.body.querySelectorAll("*")) {
		const pseudos =
			el instanceof HTMLDialogElement
				? [null, "::before", "::after", "::backdrop"]
				: [null, "::before", "::after"];
		for (const p of pseudos) {
			const v = getComputedStyle(el, p).backdropFilter;
			if (v && v !== "none")
				out.push(
					`${el.tagName.toLowerCase()}.${[...el.classList].join(".")}${[...el.attributes]
						.filter((a) => a.name.startsWith("data-ca-blur") || a.name === "data-material")
						.map((a) => `[${a.name}=${a.value}]`)
						.join("")}${p ?? ""}: ${v}`
				);
		}
	}
	return out;
}

afterEach(() => {
	for (const n of document.querySelectorAll("[data-perf-probe]")) n.remove();
	for (const a of ["data-ca-perf", "data-ca-perf-auto"]) html.removeAttribute(a);
	html.setAttribute("data-style", "solid");
	html.classList.remove("dark");
});

describe("performance mode (#665)", () => {
	it("the probe sees the stylesheet's blur rules", () => {
		expect(ROLES.length).toBeGreaterThan(8);
		expect(CLASSES.length).toBeGreaterThan(2);
	});

	for (const style of ["glass", "frosted", "chrome"])
		for (const dark of [false, true])
			it(`low removes every blur under ${style} ${dark ? "dark" : "light"}`, async () => {
				html.setAttribute("data-style", style);
				html.classList.toggle("dark", dark);
				await render(Harness);
				mountProbes();
				await settled();
				// Not blind: the same page blurs without the switch.
				expect(blurred().length).toBeGreaterThan(20);
				html.setAttribute("data-ca-perf", "low");
				expect(blurred(), blurred().join("\n")).toEqual([]);
			});

	it("auto drops the blur while the page holds live media", async () => {
		html.setAttribute("data-style", "glass");
		await render(Harness);
		mountProbes();
		html.setAttribute("data-ca-perf", "high");
		html.setAttribute("data-ca-perf-auto", "");
		await settled();
		expect(blurred().length).toBeGreaterThan(20);
		const video = document.createElement("div");
		video.dataset.caLiveMedia = "";
		video.dataset.perfProbe = "";
		document.body.append(video);
		expect(blurred(), blurred().join("\n")).toEqual([]);
		video.remove();
		expect(blurred().length).toBeGreaterThan(20);
	});

	it("an explicit high keeps the blur over live media", async () => {
		html.setAttribute("data-style", "glass");
		await render(Harness);
		mountProbes();
		html.setAttribute("data-ca-perf", "high");
		const video = document.createElement("div");
		video.dataset.caLiveMedia = "";
		video.dataset.perfProbe = "";
		document.body.append(video);
		await settled();
		expect(blurred().length).toBeGreaterThan(20);
	});

	it("data-ca-perf-safe keeps a subtree unblurred in high", async () => {
		html.setAttribute("data-style", "glass");
		const box = mountProbes();
		await settled();
		expect(blurred().length).toBeGreaterThan(20);
		box.setAttribute("data-ca-perf-safe", "");
		// Only the modal scrim (outside the subtree) still blurs.
		expect(blurred().every((b) => b.startsWith("dialog"))).toBe(true);
	});

	it("low reaches the chart tooltip, which paints its blur inline from the tokens", () => {
		html.setAttribute("data-style", "glass");
		const css = () => (chartTooltip() as { extraCssText: string }).extraCssText;
		expect(css()).toMatch(/;backdrop-filter:blur\(/);
		html.setAttribute("data-ca-perf", "low");
		expect(css()).toContain(";backdrop-filter:none;");
	});
});
