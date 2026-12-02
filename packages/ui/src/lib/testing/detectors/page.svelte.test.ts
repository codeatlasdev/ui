import { afterEach, describe, expect, it } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import { explain, getRule } from "../../rules/index.js";
import DetectorsKit from "../DetectorsKit.test.svelte";
import LibraryTargets from "./LibraryTargets.test.svelte";
import PageDetectors from "./PageDetectors.test.svelte";
import harness from "./PageDetectors.test.svelte?raw";
import {
	detectPage,
	observeNativeDialogs,
	PAGE_DETECTORS,
	type PageDetectOptions,
	type PageLike,
	type PartsData,
} from "./page.js";

// #1580 and #1581: every detector has a harness with the planted defect (a finding of that detector ONLY, under
// the rules listed) and the same harness fixed (nothing), in Chromium. The pages are plain HTML, or real components.

const BASE = `<style>*{box-sizing:border-box}body{margin:0;font:16px/1.4 system-ui,sans-serif;color:#111;background:#fff}main{padding:16px}h1{margin:0 0 12px;font-size:22px}p{margin:0 0 12px}ul,ol{list-style:none;margin:0;padding:0}</style>`;
const mount = (html: string) => {
	document.body.innerHTML = BASE + html;
};
afterEach(async () => {
	document.body.innerHTML = "";
	document.documentElement.removeAttribute("style");
	window.scrollTo(0, 0);
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	await page.viewport(414, 896);
});

/** The slice of a Playwright `Page` the detectors drive, over Vitest browser mode (Chromium). */
const playwrightLike = (): PageLike => ({
	evaluate: (fn, arg) => Promise.resolve(fn(arg as never)),
	keyboard: {
		press: async (key) => {
			await userEvent.keyboard(`{${key}}`);
		},
	},
	setViewportSize: async ({ width, height }) => {
		await page.viewport(width, height);
	},
	emulateMedia: async ({ reducedMotion }) => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: reducedMotion ?? "" }],
		});
	},
});

type Case = {
	detector: (typeof PAGE_DETECTORS)[number];
	/** What the page must give: the rules the findings report under. */
	rules: string[];
	viewport: [number, number];
	severity: "error" | "warn";
	fail: string;
	fixed: string;
	opts?: PageDetectOptions;
	/** Needs a Playwright page (a viewport, a media emulation or the Tab key). */
	pw?: boolean;
};

const rem = `<style>body{font-size:1rem}</style>`;
const para = (n: number) =>
	Array.from(
		{ length: n },
		() => "The quick brown fox jumps over the lazy dog and keeps running far away."
	).join(" ");
const dialogBox = `position:fixed;top:10px;left:10px;background:#fff;padding:8px;border:1px solid #999`;

const CASES: Case[] = [
	{
		// WCAG 2.5.8: two 16px buttons touching, each circle of 24px meets the other.
		detector: "target-size",
		rules: ["target-size"],
		viewport: [390, 844],
		severity: "error",
		fail: `<main><div style="display:flex"><button style="width:16px;height:16px;padding:0" aria-label="Edit">e</button><button style="width:16px;height:16px;padding:0" aria-label="Delete">d</button></div></main>`,
		fixed: `<main><div style="display:flex;gap:12px"><button style="width:16px;height:16px;padding:0" aria-label="Edit">e</button><button style="width:16px;height:16px;padding:0" aria-label="Delete">d</button></div><div style="display:flex;margin-top:16px"><button style="width:24px;height:24px;padding:0" aria-label="Up">u</button><button style="width:24px;height:24px;padding:0" aria-label="Down">d</button></div><p>Read <a href="#a">the terms</a> and <a href="#b">the policy</a> first.</p></main>`,
	},
	{
		// WCAG 1.4.12: a two-line box of fixed height is cut once the spacing is raised.
		detector: "text-spacing",
		rules: ["text-spacing"],
		viewport: [390, 844],
		severity: "error",
		fail: `<main><p style="height:2.6em;overflow:hidden;line-height:1.2">${para(1).slice(0, 80)}</p></main>`,
		fixed: `<main><p style="min-height:2.6em;line-height:1.2">${para(1).slice(0, 80)}</p></main>`,
	},
	{
		// WCAG 1.4.4: a label in a fixed px box is cut when the root font size doubles.
		detector: "text-zoom",
		rules: ["text-zoom"],
		viewport: [1280, 800],
		severity: "error",
		fail: `${rem}<main><div style="width:230px;overflow:hidden;white-space:nowrap">Quarterly revenue summary</div></main>`,
		fixed: `${rem}<main><div style="width:230px">Quarterly revenue summary</div></main>`,
	},
	{
		// WCAG 2.4.11: the focused button sits under a fixed bar; the twin has room above it.
		detector: "focus-obscured",
		rules: ["focus-obscured"],
		viewport: [390, 844],
		severity: "error",
		fail: `<main><h1>Order</h1><div style="height:740px"></div><button id="pay">Pay now</button></main><div style="position:fixed;left:0;right:0;bottom:0;height:64px;background:#222;color:#fff;padding:8px"><button>Chat</button></div>`,
		fixed: `<main><h1>Order</h1><div style="height:640px"></div><button id="pay">Pay now</button></main><div style="position:fixed;left:0;right:0;bottom:0;height:64px;background:#222;color:#fff;padding:8px"><button>Chat</button></div>`,
	},
	{
		// WCAG 1.4.10: a 600px box scrolls the page sideways at 320px.
		detector: "reflow",
		rules: ["reflow-320"],
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><h1>Plans</h1><div style="width:600px;height:20px;background:#ccd">Comparison</div></main>`,
		fixed: `<main><h1>Plans</h1><div style="max-width:100%;width:600px;height:20px;background:#ccd">Comparison</div><div style="overflow-x:auto;max-width:100%"><div style="width:900px;height:20px;background:#dde">Own scroll area</div></div></main>`,
		pw: true,
	},
	{
		// Reduced motion: a spinner that rotates stays rotating; the twin fades instead.
		detector: "reduced-motion",
		rules: ["reduced-motion-opacity-only"],
		viewport: [390, 844],
		severity: "error",
		fail: `<style>@keyframes spin{to{transform:rotate(360deg)}}.spin{width:20px;height:20px;background:#06c;animation:spin 2s linear infinite}</style><main><div class="spin" role="status" aria-label="Loading"></div></main>`,
		fixed: `<style>@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{50%{opacity:.4}}.spin{width:20px;height:20px;background:#06c;animation:pulse 2s linear infinite}@media (prefers-reduced-motion:no-preference){.spin{animation:spin 2s linear infinite}}</style><main><div class="spin" role="status" aria-label="Loading"></div></main>`,
		pw: true,
	},
	{
		detector: "modal-stack",
		rules: ["modal-stack"],
		viewport: [390, 844],
		severity: "error",
		fail: `<div role="dialog" aria-modal="true" aria-label="Invite" style="${dialogBox}">Invite</div><div role="dialog" aria-modal="true" aria-label="Billing" style="${dialogBox};top:80px">Billing</div>`,
		fixed: `<div role="dialog" aria-modal="true" aria-label="Invite" style="${dialogBox}">Invite</div><div role="alertdialog" aria-modal="true" aria-label="Discard" style="${dialogBox};top:80px">Discard?</div>`,
	},
	{
		// A popover that opens over the control that opened it.
		detector: "modal-stack",
		rules: ["modal-stack-popover"],
		viewport: [390, 844],
		severity: "error",
		fail: `<main><button aria-controls="menu" style="margin:40px 0 0 20px">Menu</button><div id="menu" role="dialog" aria-label="Menu" style="position:absolute;top:50px;left:20px;background:#fff;padding:8px;border:1px solid #999">Items</div></main>`,
		fixed: `<main><button aria-controls="menu" style="margin:40px 0 0 20px">Menu</button><div id="menu" role="dialog" aria-label="Menu" style="position:absolute;top:100px;left:20px;background:#fff;padding:8px;border:1px solid #999">Items</div></main>`,
	},
	{
		// Two popovers open at once.
		detector: "modal-stack",
		rules: ["modal-stack-popover"],
		viewport: [390, 844],
		severity: "error",
		fail: `<main><div role="dialog" aria-label="Filters" style="position:absolute;top:60px;left:20px;background:#fff;padding:8px;border:1px solid #999">Filters</div><div role="dialog" aria-label="Sort" style="position:absolute;top:160px;left:20px;background:#fff;padding:8px;border:1px solid #999">Sort</div></main>`,
		fixed: `<main><div role="dialog" aria-label="Filters" style="position:absolute;top:60px;left:20px;background:#fff;padding:8px;border:1px solid #999">Filters</div></main>`,
	},
	{
		// Three filled buttons in one region; the twin has one and two quiet ones.
		detector: "button-hierarchy",
		rules: ["button-hierarchy"],
		viewport: [390, 844],
		severity: "warn",
		fail: `<main><section><button class="ca-btn--filled">Save</button><button class="ca-btn--filled">Publish</button><button class="ca-btn--filled">Share</button></section></main>`,
		fixed: `<main><section><button class="ca-btn--filled">Save</button><button class="ca-btn--ghost">Publish</button><button class="ca-btn--outlined">Share</button></section><section><button class="ca-btn--filled">Another region</button></section></main>`,
	},
	{
		// The primary button deletes; the twin is the destructive variant.
		detector: "button-hierarchy",
		rules: ["button-hierarchy-destructive"],
		viewport: [390, 844],
		severity: "error",
		fail: `<main><section><button class="btn-primary">Delete account</button></section></main>`,
		fixed: `<main><section><button class="ca-btn--destructive">Delete account</button></section></main>`,
	},
	{
		// In a dialog the default button is trailing and Cancel leading.
		detector: "button-hierarchy",
		rules: ["button-hierarchy-order"],
		viewport: [390, 844],
		severity: "warn",
		fail: `<div role="dialog" aria-label="Remove member" style="${dialogBox}"><p>Save the changes?</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="ca-btn--filled">Save</button><button class="ca-btn--ghost">Cancel</button></div></div>`,
		fixed: `<div role="dialog" aria-label="Remove member" style="${dialogBox}"><p>Save the changes?</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="ca-btn--ghost">Cancel</button><button class="ca-btn--filled">Save</button></div></div>`,
	},
	{
		// A paragraph of about 150 characters a line.
		detector: "line-length",
		rules: ["line-length-max"],
		viewport: [1280, 800],
		severity: "error",
		fail: `<main style="padding:0"><p>${para(8)}</p></main>`,
		fixed: `<main style="padding:0"><p style="max-width:40ch">${para(8)}</p></main>`,
	},
	{
		// A column of about 77 characters a line: under the error, over the comfortable range.
		detector: "line-length",
		rules: ["line-length"],
		viewport: [1280, 800],
		severity: "warn",
		fail: `<main style="padding:0"><p style="max-width:60ch">${para(8)}</p></main>`,
		fixed: `<main style="padding:0"><p style="max-width:40ch">${para(8)}</p></main>`,
	},
	{
		// A column of about 28 characters, six lines.
		detector: "line-length",
		rules: ["line-length"],
		viewport: [1280, 800],
		severity: "warn",
		fail: `<main style="padding:0"><p style="max-width:28ch">${para(3)}</p></main>`,
		fixed: `<main style="padding:0"><p style="max-width:40ch">${para(3)}</p></main>`,
	},
	{
		// A font size, a line height, a radius, a shadow and a duration outside the token scales.
		detector: "off-scale",
		rules: ["off-scale-duration", "off-scale-radius", "off-scale-shadow", "off-scale-type"],
		viewport: [390, 844],
		severity: "warn",
		fail: `<main><p style="font-size:21.3px;line-height:1.7">Heading text</p><div style="border-radius:7px;box-shadow:0 3px 7px rgba(0,0,0,.3);transition:opacity 333ms;padding:8px;border:1px solid #ccc">Card</div></main>`,
		fixed: `<main><p style="font-size:var(--ca-font-size-lg);line-height:var(--ca-line-height-relaxed)">Heading text</p><div style="border-radius:var(--ca-radius-md);box-shadow:var(--ca-shadow-md);transition:opacity var(--ca-duration-base);padding:8px;border:1px solid #ccc">Card</div></main>`,
	},
];

describe("detectors of standards (#1580)", () => {
	it("has a case for every detector of the page subpath", () => {
		expect(
			[
				...new Set([
					...CASES.map((c) => c.detector),
					"reimplemented-component",
					"contract",
					"part-override",
				]),
			].sort()
		).toEqual([...PAGE_DETECTORS].sort());
	});

	for (const c of CASES) {
		it(`${c.rules[0]}: the failing page is reported by it alone, the fixed one is clean`, async () => {
			await page.viewport(...c.viewport);
			const target = c.pw ? playwrightLike() : window;
			const opts = { ...c.opts, only: [c.detector] };
			mount(c.fail);
			const found = await detectPage(target, opts);
			expect(found.map((f) => `${f.detector}:${f.severity}`)).toEqual(
				found.map(() => `${c.detector}:${c.severity}`)
			);
			expect([...new Set(found.map((f) => f.rule))].sort()).toEqual([...c.rules].sort());
			// The finding says what was measured; the registry gives its check, why and fix, under the rule it names.
			const rule = getRule(found[0].rule as string);
			expect(rule?.detector).toBe(c.detector);
			const explained = explain(found[0]);
			expect(explained).toMatchObject({
				rule: found[0].rule,
				measured: found[0].message,
				check: rule?.check,
				fix: rule?.fix,
			});
			mount(c.fixed);
			expect(await detectPage(target, opts)).toEqual([]);
		});
	}
});

// The real parts of a component, as `dist/parts.json` lists them: `ca-x-aside-layout` is internal to PageFrame.
const PARTS: PartsData = {
	components: [
		{
			name: "PageFrame",
			parts: [
				{ name: "ca-page-frame", stable: true },
				{ name: "ca-x-aside-layout", stable: false },
			],
			variables: ["--ca-aside-top", "--ca-aside-width"],
			data: [],
		},
	],
};

const COMPONENT_CASES: {
	defect: string;
	detector: "reimplemented-component" | "contract" | "part-override";
	severity: "error" | "warn";
	says: RegExp;
}[] = [
	{
		defect: "clickable",
		detector: "reimplemented-component",
		severity: "error",
		says: /use Button/,
	},
	{
		defect: "backdrop",
		detector: "reimplemented-component",
		severity: "error",
		says: /use Dialog, Sheet or Drawer/,
	},
	{ defect: "tabs", detector: "reimplemented-component", severity: "warn", says: /use Tabs/ },
	{
		defect: "link",
		detector: "reimplemented-component",
		severity: "warn",
		says: /use ExternalLink/,
	},
	{ defect: "dialog-title", detector: "contract", severity: "error", says: /pass title to Dialog/ },
	{
		defect: "icon-name",
		detector: "contract",
		severity: "error",
		says: /pass aria-label to Button or IconButton/,
	},
	{ defect: "empty", detector: "contract", severity: "error", says: /add an EmptyState/ },
	{ defect: "z-index", detector: "contract", severity: "error", says: /use a --ca-z-\* token/ },
	{
		defect: "part",
		detector: "part-override",
		severity: "warn",
		says: /an internal part of PageFrame; use --ca-aside-top, --ca-aside-width/,
	},
];

describe("detectors that know the components (#1581)", () => {
	for (const c of COMPONENT_CASES)
		it(`${c.detector}: ${c.defect} fails with the component to use, the fixed one is clean`, async () => {
			await page.viewport(390, 844);
			const opts = { only: [c.detector], parts: PARTS };
			const screen = await render(PageDetectors, { defect: c.defect });
			await settled();
			const found = await detectPage(window, opts);
			expect(found.length).toBeGreaterThan(0);
			expect(found.map((f) => `${f.detector}:${f.severity}`)).toEqual(
				found.map(() => `${c.detector}:${c.severity}`)
			);
			expect(found[0].message).toMatch(c.says);
			expect(found.every((f) => f.owner === "app")).toBe(true);
			expect(explain(found[0]).fix).toBe(getRule(c.detector)?.fix);
			screen.unmount();
			await render(PageDetectors, { defect: c.defect, fixed: true });
			await settled();
			expect(await detectPage(window, opts)).toEqual([]);
		});

	it("off-scale names each value that is off its scale, and none that is a step", async () => {
		await page.viewport(390, 844);
		mount(CASES.find((c) => c.rules.includes("off-scale-type"))?.fail ?? "");
		const found = await detectPage(window, { only: ["off-scale"] });
		expect(found.map((f) => f.message.replace(/ \(.*\)/, "").replace(/"[^"]*"/, "$"))).toEqual([
			"font-size 21.3px is not a step of the type scale",
			"line-height 1.70 is not a step of the line-height scale",
			"border-radius 7px is not a step of the radius scale",
			"box-shadow $ is not a step of the shadow scale",
			"duration 333ms is not a step of the duration scale",
		]);
		// The scales are the page's own: a theme that changes a token changes what is off the scale.
		document.documentElement.style.setProperty("--ca-radius-scale", "0.7");
		const [radius] = (await detectPage(window, { only: ["off-scale"] })).filter(
			(f) => f.rule === "off-scale-radius"
		);
		expect(radius).toBeUndefined();
		document.documentElement.style.removeProperty("--ca-radius-scale");
	});

	it("a native alert, confirm or prompt is recorded and names the component to use", async () => {
		const w = window as unknown as Record<string, unknown>;
		const kept = { alert: window.alert, confirm: window.confirm, prompt: window.prompt };
		w.alert = () => undefined;
		w.confirm = () => true;
		w.prompt = () => null;
		w.__caNative = undefined;
		try {
			observeNativeDialogs();
			mount("<main><p>Files</p></main>");
			expect(await detectPage(window, { only: ["reimplemented-component"] })).toEqual([]);
			window.confirm("Delete the file?");
			window.alert("Saved");
			const found = await detectPage(window, { only: ["reimplemented-component"] });
			expect(found.map((f) => f.message)).toEqual([
				'window.confirm("Delete the file?") was called; use AlertDialog',
				'window.alert("Saved") was called; use Toaster or AlertDialog',
			]);
		} finally {
			Object.assign(w, kept);
			w.__caNative = undefined;
		}
	});

	// The same defect, from the library and from the app: a 12px control whose size comes from the library's
	// layer is the library's; once the app writes a rule on it, it is the app's.
	const tiny = `<main><div style="display:flex"><button class="ca-probe" aria-label="a">a</button><button class="ca-probe" aria-label="b">b</button></div></main>`;
	const fromLibrary = `<style>@layer ca.components{.ca-probe{display:block;width:12px;height:12px;padding:0}}</style>`;
	it("attribution: the library's own undersized control is the library's, the app's override is the app's", async () => {
		await page.viewport(390, 844);
		mount(fromLibrary + tiny);
		const lib = await detectPage(window, { only: ["target-size"] });
		expect(lib.map((f) => f.owner)).toEqual(["library", "library"]);
		mount(`${fromLibrary}<style>.ca-probe{width:12px;height:12px}</style>${tiny}`);
		const app = await detectPage(window, { only: ["target-size"] });
		expect(app.map((f) => f.owner)).toEqual(["app", "app"]);
		mount(
			`${fromLibrary}${tiny.replaceAll('class="ca-probe"', 'class="ca-probe" style="width:12px"')}`
		);
		expect((await detectPage(window, { only: ["target-size"] })).map((f) => f.owner)).toEqual([
			"app",
			"app",
		]);
		mount(
			`<main><div style="display:flex"><button style="width:12px;height:12px;padding:0">a</button><button style="width:12px;height:12px;padding:0">b</button></div></main>`
		);
		expect((await detectPage(window, { only: ["target-size"] })).map((f) => f.owner)).toEqual([
			"app",
			"app",
		]);
	});

	it("source: the finding carries file, line and column of the element in a dev build", async () => {
		await page.viewport(390, 844);
		await render(PageDetectors, { defect: "source" });
		const lines = harness.split("\n");
		const at = (needle: string) => {
			const i = lines.findIndex((l) => l.includes(needle));
			return { line: i + 1, column: lines[i].indexOf(needle) + 1 };
		};
		const found = await detectPage(window, { only: ["contract", "target-size"] });
		const file = (f: { source?: { file: string } }) => f.source?.file.split("/").pop();
		// A library element: where the app wrote the component, not the library's own template.
		const lib = found.find((f) => f.detector === "contract");
		expect(file(lib ?? {})).toBe("PageDetectors.test.svelte");
		expect(lib?.source).toMatchObject(at('<Button aria-label="">'));
		// An element of the app: where it is written.
		const mine = found.find((f) => f.detector === "target-size");
		expect(mine?.source).toMatchObject(at('<button style="width: 16px'));
		expect(explain(mine ?? found[0]).source).toEqual(mine?.source);
	});

	it("source: a page with no Svelte metadata (a production build) has no source, only the selector", async () => {
		await page.viewport(390, 844);
		mount(CASES[0].fail);
		const found = await detectPage(window, { only: ["target-size"] });
		expect(found.length).toBeGreaterThan(0);
		expect(found.every((f) => f.source === undefined && f.selector)).toBe(true);
	});
});

describe("detectPage()", () => {
	it("under a coarse pointer a target under 44px is a warning, and 44px is clean", async () => {
		await page.viewport(390, 844);
		mount(
			`<main><button style="width:30px;height:30px;padding:0" aria-label="a">a</button></main>`
		);
		expect(await detectPage(window, { only: ["target-size"], coarse: false })).toEqual([]);
		const [f, ...rest] = await detectPage(window, { only: ["target-size"], coarse: true });
		expect([f.severity, f.rule, rest.length]).toEqual(["warn", "target-size-coarse", 0]);
		expect(f.message).toContain("30x30px under a coarse pointer");
		mount(
			`<main><button style="width:44px;height:44px;padding:0" aria-label="a">a</button></main>`
		);
		expect(await detectPage(window, { only: ["target-size"], coarse: true })).toEqual([]);
	});

	it("rejects a detector it does not know, one the target cannot drive, and part-override without parts", async () => {
		await expect(detectPage(window, { only: ["nope"] })).rejects.toThrow("unknown detector: nope");
		await expect(detectPage(window, { only: ["reflow"] })).rejects.toThrow(
			"needs a Playwright page"
		);
		await expect(detectPage(window, { only: ["reduced-motion"] })).rejects.toThrow(
			"needs a Playwright page"
		);
		await expect(detectPage(window, { only: ["part-override"] })).rejects.toThrow("needs `parts`");
	});

	it("without an `only`, a Window runs what it can drive and skips reflow and reduced-motion", async () => {
		await page.viewport(1280, 800);
		mount(CASES[4].fail);
		expect(await detectPage(window)).toEqual([]);
		expect((await detectPage(playwrightLike())).map((f) => f.rule)).toEqual(["reflow-320"]);
	});

	it("puts the page back: viewport, emulation, root font size, probe styles, focus and scroll", async () => {
		await page.viewport(1280, 800);
		mount(
			`${CASES[2].fail}<style>@keyframes spin{to{transform:rotate(360deg)}}.spin{animation:spin 2s linear infinite}</style><div class="spin" style="width:10px;height:10px"></div><button id="a">A</button>`
		);
		(document.getElementById("a") as HTMLElement).focus();
		document.documentElement.style.fontSize = "17px";
		await detectPage(playwrightLike());
		expect([innerWidth, innerHeight]).toEqual([1280, 800]);
		expect(matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(false);
		expect(document.documentElement.style.fontSize).toBe("17px");
		expect(
			document.querySelector(
				"style[data-ca-probe],[data-ca-cut],[data-ca-seen],[data-ca-zoom-prev]"
			)
		).toBeNull();
		expect(document.documentElement.dataset.caZoomPrev).toBeUndefined();
		expect(scrollY).toBe(0);
	});

	it("the focus order is walked with the real Tab key on a page, and focus-obscured finds the same", async () => {
		await page.viewport(390, 844);
		mount(CASES[3].fail);
		const found = await detectPage(playwrightLike(), { only: ["focus-obscured"] });
		expect(found.map((f) => f.rule)).toEqual(["focus-obscured"]);
		expect(found[0].message).toContain('"Pay now"');
		mount(CASES[3].fixed);
		expect(await detectPage(playwrightLike(), { only: ["focus-obscured"] })).toEqual([]);
	});

	it("a clean page of kit components gives nothing, at 390px and 1440px, on every detector", async () => {
		for (const [w, h] of [
			[390, 844],
			[1440, 900],
		] as const) {
			await page.viewport(w, h);
			const screen = await render(DetectorsKit);
			const found = await detectPage(playwrightLike(), { parts: PARTS });
			expect(found.map((f) => `${f.rule}: ${f.message}`)).toEqual([]);
			screen.unmount();
		}
	});
});

describe("target-size on a screen built from library defaults (#1618)", () => {
	// A screen of one of each interactive component, judged under a real coarse pointer (CDP touch emulation makes
	// `(pointer: coarse)` match), so the library's own 44px rule applies. The detector is NOT told `coarse`.
	const run = async (small: boolean) => {
		await page.viewport(390, 844);
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		try {
			render(LibraryTargets, { small });
			await settled();
			expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			return await detectPage(window, { only: ["target-size"] });
		} finally {
			await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
		}
	};

	it("reports nothing for the library's defaults", async () => {
		expect((await run(false)).map((f) => f.message)).toEqual([]);
	});

	it("still catches a small custom button on the same page", async () => {
		const found = await run(true);
		expect(found.map((f) => [f.rule, f.selector])).toEqual([
			["target-size-coarse", "#custom-small"],
		]);
	});

	it("measures a text input by the field box around it, and still flags a small box", async () => {
		const field = (h: number) =>
			`<main><div data-ca-field-ring style="width:300px;height:${h}px;padding:6px"><input aria-label="Name" style="width:100%;height:18px;padding:0"></div></main>`;
		await page.viewport(390, 844);
		mount(field(44));
		expect(await detectPage(window, { only: ["target-size"], coarse: true })).toEqual([]);
		mount(field(30));
		const [f, ...rest] = await detectPage(window, { only: ["target-size"], coarse: true });
		expect([f.rule, rest.length, f.message]).toEqual([
			"target-size-coarse",
			0,
			expect.stringContaining("300x30px"),
		]);
	});
});
