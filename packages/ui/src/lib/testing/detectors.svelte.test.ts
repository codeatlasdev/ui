import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { explain, getRule } from "../rules/index.js";
import DetectorsKit from "./DetectorsKit.test.svelte";
import { DEFAULTS, DETECTORS, detect, observeShifts } from "./detectors.js";
import FinishRecord from "./FinishRecord.test.svelte";
import FinishSheet from "./FinishSheet.test.svelte";

// #1290: every detector has a page that fails with a finding from that detector ONLY, and a fixed twin
// that gives nothing. The pages are plain HTML, like the customer's apps the detectors run on. WebKit runs
// the same pages in Atlas's runner (Vitest browser mode here is Chromium).

const BASE = `<style>*{box-sizing:border-box}body{margin:0;font:16px/1.4 system-ui,sans-serif;color:#111;background:#fff}main{padding:16px}h1{margin:0 0 12px;font-size:22px}p{margin:0 0 12px}ul,ol{list-style:none;margin:0;padding:0}</style>`;
const mount = (html: string) => {
	document.body.innerHTML = BASE + html;
};
afterEach(() => {
	document.body.innerHTML = "";
	window.scrollTo(0, 0);
});

type Case = {
	detector: (typeof DETECTORS)[number];
	viewport: [number, number];
	severity: "error" | "warn";
	fail: string;
	fixed: string;
	opts?: Parameters<typeof detect>[1];
};

const lines = (n: number, what: string) =>
	Array.from({ length: n }, (_, i) => `<p>${what} ${i + 1}</p>`).join("");
const card = "border:1px solid #ccc;padding:16px;background:#f7f7f7";

const CASES: Case[] = [
	{
		// The 490px band of codeatlasdev/atlas#215.
		detector: "empty-band",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><h1>Plans</h1><p>Choose a plan for your team.</p></main><div style="height:490px" data-testid="hole"></div><main><h2>Billing</h2><p>Invoices appear here.</p></main>`,
		fixed: `<main><h1>Plans</h1><p>Choose a plan for your team.</p></main><div style="height:48px"></div><main><h2>Billing</h2><p>Invoices appear here.</p></main>`,
	},
	{
		detector: "gutter",
		viewport: [390, 844],
		severity: "error",
		fail: `<h1 style="padding:0 16px">Settings</h1><p style="padding:0 4px">This paragraph is glued to the left edge of the phone.</p><main><p>Fine content.</p></main>`,
		fixed: `<h1 style="padding:0 16px">Settings</h1><p style="padding:0 16px">This paragraph keeps its gutter on the phone.</p><main><p>Fine content.</p></main>`,
	},
	{
		// #1736: a box wider than the window pushes the whole page sideways; one that scrolls inside itself does not.
		detector: "sideways-scroll",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><h1>Report</h1><div data-testid="wide" style="width:1600px;height:40px;background:#eee"></div></main>`,
		fixed: `<main><h1>Report</h1><div style="overflow-x:auto"><div style="width:1600px;height:40px;background:#eee"></div></div></main>`,
	},
	{
		detector: "sibling-overlap",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><h1>Cart</h1><div style="display:flex;flex-direction:column"><div style="height:60px;background:#def;padding:8px">Item A, 2 x 9.90</div><div style="height:60px;background:#fed;padding:8px;margin-top:-30px">Item B, 1 x 19.90</div></div></main>`,
		fixed: `<main><h1>Cart</h1><div style="display:flex;flex-direction:column"><div style="height:60px;background:#def;padding:8px">Item A, 2 x 9.90</div><div style="height:60px;background:#fed;padding:8px;margin-top:8px">Item B, 1 x 19.90</div></div><div role="tooltip" style="position:absolute;top:90px;left:40px;background:#000;color:#fff;padding:4px">An overlay may cover siblings</div></main>`,
	},
	{
		detector: "raw-text",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><h1>user_profile_settings</h1><label for="n">billing-address-line</label><input id="n"><button>550e8400-e29b-41d4-a716-446655440000</button></main>`,
		fixed: `<main><h1>Profile settings</h1><label for="n">Billing address</label><input id="n"><button>Save changes</button><p>The id user_profile_settings in a paragraph is prose, not a title.</p></main>`,
	},
	{
		detector: "action-hierarchy",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><h1>Checkout</h1><div class="actions"><button data-variant="primary">Pay now</button><button class="btn-primary">Save for later</button></div></main>`,
		fixed: `<main><h1>Checkout</h1><div class="actions"><button data-variant="primary">Pay now</button><button data-variant="secondary">Save for later</button></div><div class="actions"><button class="btn-primary">Other group, own primary</button></div></main>`,
	},
	{
		// The control blurs itself when activated: the focus falls to the body.
		detector: "focus-after-tap",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><h1>Filters</h1><button id="f" onclick="this.blur()">Open filters</button></main>`,
		fixed: `<main><h1>Filters</h1><button id="f" onclick="this.focus()">Open filters</button></main>`,
	},
	{
		// R1: the feed sets the height of its row, the queue beside it is a box of wallpaper.
		detector: "stretched-card",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><h1>Home</h1><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px"><section style="${card}"><h2>Feed</h2>${lines(8, "Message from customer")}</section><section style="${card}"><h2>Queue</h2><p>One item</p></section></div></main>`,
		fixed: `<main><h1>Home</h1><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start"><section style="${card}"><h2>Feed</h2>${lines(8, "Message from customer")}</section><section style="${card}"><h2>Queue</h2><p>One item</p></section></div></main>`,
	},
	{
		// R4: a number and its label, nothing to compare it with.
		detector: "lonely-kpi",
		viewport: [1280, 800],
		severity: "warn",
		fail: `<main><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${[
			"1,284|Open chats",
			"940|Resolved",
			"37|Waiting",
		]
			.map(
				(t) =>
					`<div style="${card}"><div style="font-size:32px;font-variant-numeric:tabular-nums">${t.split("|")[0]}</div><div>${t.split("|")[1]}</div></div>`
			)
			.join("")}</div></main>`,
		fixed: `<main><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${[
			"1,284|Open chats|+12% vs last week",
			"940|Resolved|-3% vs last week",
			"37|Waiting|since 9:00",
		]
			.map(
				(t) =>
					`<div style="${card}"><div style="font-size:32px;font-variant-numeric:tabular-nums">${t.split("|")[0]}</div><div>${t.split("|")[1]}</div><div>${t.split("|")[2]}</div></div>`
			)
			.join("")}</div></main>`,
	},
	{
		// R5: three queue cards, two of them say "nobody here".
		detector: "repeated-empty",
		viewport: [1280, 800],
		severity: "warn",
		fail: `<main><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-items:start"><div style="${card}"><h3>Open</h3><p>Ana, 9:41</p><p>Bruno, 9:52</p></div><div style="${card}"><h3>Reactivate</h3><p>Nobody in this queue right now</p></div><div style="${card}"><h3>Referrals</h3><p>Nobody in this queue right now</p></div></div></main>`,
		fixed: `<main><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-items:start"><div style="${card}"><h3>Open</h3><p>Ana, 9:41</p><p>Bruno, 9:52</p></div></div><p>Nothing pending in Reactivate and Referrals.</p></main>`,
	},
	{
		// R7: a step label in a column of eight characters, three lines of one or two words.
		detector: "label-measure",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><ol style="display:flex"><li class="step" style="width:90px"><span>Confirm your billing address now</span></li><li class="step" style="width:90px"><span>Choose your plan today</span></li></ol></main>`,
		fixed: `<main><ol><li class="step"><span>Confirm your billing address now</span></li><li class="step"><span>Choose your plan today</span></li></ol></main>`,
	},
	{
		// A header nav that ran out of room: "Theme editor" breaks into two lines while its siblings stay on one.
		detector: "control-wrap",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><nav aria-label="Sections" style="display:flex;width:430px;gap:4px"><a href="/docs" style="padding:0 12px">Docs</a><a href="/gallery" style="padding:0 12px">Gallery</a><a href="/templates" style="padding:0 12px">Templates</a><a href="/theme" style="padding:0 12px">Theme editor</a><a href="/changelog" style="padding:0 12px">Changelog</a></nav></main>`,
		fixed: `<main><nav aria-label="Sections" style="display:flex;width:520px;gap:4px"><a href="/docs" style="padding:0 12px;white-space:nowrap">Docs</a><a href="/gallery" style="padding:0 12px;white-space:nowrap">Gallery</a><a href="/templates" style="padding:0 12px;white-space:nowrap">Templates</a><a href="/theme" style="padding:0 12px;white-space:nowrap">Theme editor</a><a href="/changelog" style="padding:0 12px;white-space:nowrap">Changelog</a></nav><p style="max-width:20ch">A paragraph of running text that wraps over several lines is not a control and is fine.</p></main>`,
	},
	{
		// The theme studio's tabs: the panel's card starts 2px under the tab list, so the two read as one block.
		detector: "glued-panel",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><div role="tablist" aria-label="Panels" style="display:flex;gap:4px"><button role="tab" aria-selected="true">Controls</button><button role="tab" aria-selected="false">Looks</button></div><div role="tabpanel" style="margin-top:2px"><div style="${card}"><h3>Brand</h3></div></div></main>`,
		fixed: `<main><div role="tablist" aria-label="Panels" style="display:flex;gap:4px"><button role="tab" aria-selected="true">Controls</button><button role="tab" aria-selected="false">Looks</button></div><div role="tabpanel" style="margin-top:12px"><div style="${card}"><h3>Brand</h3></div></div></main>`,
	},
	{
		// A label pushed off the optical center: 6px of padding on top only, so the caps sit 3px low.
		detector: "optical-center",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><button style="display:inline-flex;align-items:center;height:40px;padding:6px 16px 0;font:500 14px/20px system-ui">Save changes</button></main>`,
		fixed: `<main><button style="display:inline-flex;align-items:center;height:40px;padding:0 16px;font:500 14px/20px system-ui;text-box:trim-both cap alphabetic">Save changes</button></main>`,
	},
	{
		// R8: the line between two steps is a hundred times longer than what it joins.
		detector: "long-connector",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><ol style="display:flex;align-items:center"><li><span>Account</span></li><li class="stepper__line" aria-hidden="true" style="flex:1;height:2px;background:#999"></li><li><span>Plan</span></li></ol></main>`,
		fixed: `<main><ol style="display:flex;align-items:center"><li><span>Account</span></li><li class="stepper__line" aria-hidden="true" style="flex:0 1 32px;height:2px;background:#999"></li><li><span>Plan</span></li></ol></main>`,
	},
	{
		// R9: the description is beside the title in the first row and below it in the others.
		detector: "row-alignment",
		viewport: [1280, 800],
		severity: "error",
		fail: `<main><ul><li style="display:flex;gap:8px"><b>Ana Souza</b><span class="d">Waiting since 9:41</span></li><li><b>Bruno Lima</b><div class="d">Waiting since 9:52</div></li><li><b>Carla Dias</b><div class="d">Waiting since 10:03</div></li></ul></main>`,
		fixed: `<main><ul><li><b>Ana Souza</b><div class="d">Waiting since 9:41</div></li><li><b>Bruno Lima</b><div class="d">Waiting since 9:52</div></li><li><b>Carla Dias</b><div class="d">Waiting since 10:03</div></li></ul></main>`,
	},
	{
		// R14: a column of numbers in proportional digits.
		detector: "proportional-digits",
		viewport: [1280, 800],
		severity: "warn",
		fail: `<main><table><tr><th>Month</th><th>Total</th></tr><tr><td>May</td><td>1,284</td></tr><tr><td>June</td><td>2,310</td></tr></table></main>`,
		fixed: `<main><table><tr><th>Month</th><th>Total</th></tr><tr><td>May</td><td style="font-variant-numeric:tabular-nums">1,284</td></tr><tr><td>June</td><td style="font-variant-numeric:tabular-nums">2,310</td></tr></table></main>`,
	},
	{
		// #1085: the value is cut with ellipsis while most of the row is free.
		detector: "truncated-with-room",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><div style="display:flex;width:100%"><span style="display:block;width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Visto Americano, renovação do visto e entrevista consular</span></div></main>`,
		fixed: `<main><div style="display:flex;width:100%"><span style="display:block;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Visto Americano, renovação do visto e entrevista consular</span></div></main>`,
	},
	{
		// #1085: a stack of fields of different widths.
		detector: "edge-mismatch",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><form style="display:grid;gap:12px;justify-items:start"><label>Funnel<br><input style="width:300px"></label><label>Owner<br><input style="width:240px"></label><label>Month<br><input style="width:300px"></label></form></main>`,
		fixed: `<main><form style="display:grid;gap:12px"><label>Funnel<br><input style="width:100%"></label><label>Owner<br><input style="width:100%"></label><label>Month<br><input style="width:100%"></label></form></main>`,
	},
	{
		// #1085: three fields glued together, 2px between them; the twin has 12px.
		detector: "tight-stack",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><form style="display:grid;gap:2px"><label>Funnel<input style="width:100%"></label><label>Owner<input style="width:100%"></label><label>Month<input style="width:100%"></label></form></main>`,
		fixed: `<main><form style="display:grid;gap:12px"><label>Funnel<input style="width:100%"></label><label>Owner<input style="width:100%"></label><label>Month<input style="width:100%"></label></form><form style="display:flex;gap:2px"><input style="width:50%" aria-label="Day"><input style="width:50%" aria-label="Year"></form></main>`,
	},
	{
		// #1085: the status pill is as tall and as filled as the button beside it.
		detector: "status-as-action",
		viewport: [390, 844],
		severity: "error",
		fail: `<main><div style="display:flex;gap:8px;align-items:center"><button style="height:40px;padding:0 16px;border:0;border-radius:20px;background:#06c;color:#fff">Run all</button><span class="badge" style="display:inline-flex;align-items:center;height:40px;padding:0 16px;border-radius:20px;background:#fdd;font-weight:600">stopped</span></div></main>`,
		fixed: `<main><div style="display:flex;gap:8px;align-items:center"><button style="height:40px;padding:0 16px;border:0;border-radius:20px;background:#06c;color:#fff">Run all</button><span class="badge" style="display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:4px;background:#fdd;font-size:12px">stopped</span></div><section><div style="display:flex;gap:8px"><span class="badge" style="display:inline-flex;align-items:center;height:40px;padding:0 16px;background:#fdd">no button here</span></div></section></main>`,
	},
];
/** The failing page of a detector's case: by name, so a new case never shifts what another test mounts. */
const failOf = (detector: Case["detector"]): string => {
	const c = CASES.find((x) => x.detector === detector);
	if (!c) throw new Error(`no case for ${detector}`);
	return c.fail;
};

describe("detectors (#1290, #1003, #1085)", () => {
	it("has a case for every detector but cls", () => {
		expect(CASES.map((c) => c.detector).sort()).toEqual(
			DETECTORS.filter((d) => d !== "cls").sort()
		);
	});

	it("sibling-overlap: shapes of an SVG drawing overlap by design and are not reported", async () => {
		await page.viewport(1280, 800);
		mount(
			`<main><svg viewBox="0 0 200 100" width="400" height="200"><rect x="10" y="10" width="120" height="60" fill="#eee"/><rect x="60" y="30" width="120" height="60" fill="#ccc"/><text x="70" y="60">label</text></svg></main>`
		);
		expect(await detect(window, { only: ["sibling-overlap"] })).toEqual([]);
	});

	it("sibling-overlap: two inline runs of one wrapped line are not reported", async () => {
		// The first <code> wraps onto a second line: its bounding box spans the whole paragraph and
		// contains the second <code>, but no glyph of one covers the other.
		await page.viewport(1280, 800);
		mount(
			`<main><p style="width:240px;font:16px/24px monospace"><code>codeatlas-ui init --agents auto</code> then <code>check</code></p></main>`
		);
		expect(await detect(window, { only: ["sibling-overlap"] })).toEqual([]);
	});

	it("status-as-action: a button far from the status in the same region is not beside it", async () => {
		// A status in a panel's top bar and a button 320px further down the panel.
		await page.viewport(1280, 800);
		mount(
			`<main><section><header style="display:flex;justify-content:space-between;align-items:center"><b>Northwind</b><span role="status" style="display:inline-flex;align-items:center;height:28px;padding:0 10px;border-radius:14px;background:#dfd">All systems normal</span></header><div style="height:320px"></div><button style="height:30px;padding:0 12px;border:1px solid #c40;background:#fff">Ship it</button></section></main>`
		);
		expect(await detect(window, { only: ["status-as-action"] })).toEqual([]);
	});

	it("label-measure: a paragraph inside a step is running text, not a label", async () => {
		// A numbered steps list: the step's title is a label, the paragraph under it may run long.
		await page.viewport(390, 844);
		mount(
			`<main><ol class="steps"><li><strong>Import the stylesheet</strong><p style="width:240px">In your root layout import the global stylesheet once, then start the theme store when the page mounts, and every component follows the theme.</p></li></ol></main>`
		);
		expect(await detect(window, { only: ["label-measure"] })).toEqual([]);
	});

	it("repeated-empty: a control whose label starts with 'No' is not an empty state", async () => {
		// A list of rules, each a disclosure button titled with a prohibition ("No literal 100vh").
		await page.viewport(1280, 800);
		mount(
			`<main><ul><li><button type="button"><code>reflow-320</code> <span>No two-dimensional scrolling at 320 px</span></button></li><li><button type="button"><code>viewport-unit</code> <span>No literal 100vh in app CSS</span></button></li><li><button type="button"><code>gutter</code> <span>Content keeps its gutter</span></button></li></ul></main>`
		);
		expect(await detect(window, { only: ["repeated-empty"] })).toEqual([]);
	});

	it("stretched-card: a navigation column beside the content is the frame, not a card", async () => {
		// An app shell: a painted 200px panel with five links runs the height of the page beside the
		// content, and a section panel (`aside`) runs it beside a narrow rail that is full of icons.
		await page.viewport(1280, 800);
		mount(
			`<div style="display:flex;min-height:600px"><div style="${card};width:200px;flex:0 0 auto">${lines(5, "Section")}</div><main style="${card};flex:1">${lines(24, "Report row")}</main></div>`
		);
		expect(await detect(window, { only: ["stretched-card"] })).toEqual([]);
		mount(
			`<div style="display:flex;height:600px"><nav style="${card};width:52px;flex:0 0 auto">${lines(24, "•")}</nav><aside style="${card};width:200px;flex:0 0 auto">${lines(3, "Page")}</aside><main style="flex:1"></main></div>`
		);
		expect(await detect(window, { only: ["stretched-card"] })).toEqual([]);
	});

	for (const c of CASES) {
		it(`${c.detector}: the failing page is reported by it alone, the fixed one is clean`, async () => {
			await page.viewport(...c.viewport);
			mount(c.fail);
			const found = await detect(window, c.opts);
			expect(found.map((f) => `${f.detector}:${f.severity}`)).toEqual(
				found.map(() => `${c.detector}:${c.severity}`)
			);
			expect(found.length).toBeGreaterThan(0);
			// The finding says what was measured; the registry gives its check, why and fix.
			const rule = getRule(c.detector);
			const explained = explain(found[0]);
			expect(explained).toMatchObject({
				rule: c.detector,
				measured: found[0].message,
				check: rule?.check,
				why: rule?.why,
				fix: rule?.fix,
			});
			expect(explained.message).toBe(
				`${found[0].message}. Check: ${rule?.check} Why: ${rule?.why} Fix: ${rule?.fix}`
			);
			// `only` runs just that detector and gives the same findings.
			expect(await detect(window, { ...c.opts, only: [c.detector] })).toEqual(found);
			mount(c.fixed);
			expect(await detect(window, c.opts)).toEqual([]);
		});
	}

	it("empty-band: the 490px band fails and the limit is an option", async () => {
		await page.viewport(390, 844);
		mount(failOf("empty-band"));
		const [f] = await detect(window);
		expect(f.rect?.height).toBeGreaterThanOrEqual(490);
		expect(f.rect?.y).toBeGreaterThan(50);
		expect(await detect(window, { emptyBandPx: 600 })).toEqual([]);
	});

	// #1760: a Screen whose panes scroll is one window tall; a short list at the top of it leaves the pane's own room.
	it("empty-band: the room below short content in a pane-scrolled Screen is not a hole", async () => {
		await page.viewport(390, 844);
		const screen = (cls: string) =>
			`<main><h1>Inbox</h1></main><div class="${cls}" style="height:780px"><ul><li>Two messages</li><li>Today</li></ul></div><footer><p>Help</p></footer>`;
		mount(screen("ca-screen-frame--panes"));
		expect(await detect(window, { only: ["empty-band"] })).toEqual([]);
		// The same page outside such a frame still has its hole.
		mount(screen("plain"));
		expect((await detect(window, { only: ["empty-band"] })).length).toBe(1);
	});

	it("gutter: the 1x1 live region of announce() hugging the edge is not text", async () => {
		await page.viewport(390, 844);
		// What `announce()` appends (utils/announce.ts): fixed, 1px, -1px margin, clipped.
		const live = `<div aria-live="polite" style="position:fixed;left:0;top:0;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0">Saved</div>`;
		mount(`<main><h1>Settings</h1><p>Fine content.</p></main>${live}`);
		expect(await detect(window, { only: ["gutter"] })).toEqual([]);
		// The same box unclipped is real text at the edge: the fix is the clip, not the position.
		mount(
			`<main><h1>Settings</h1></main><p style="position:fixed;left:0;top:200px;margin:0">Saved</p>`
		);
		expect((await detect(window, { only: ["gutter"] })).length).toBe(1);
	});

	// #1748: an icon button's label for screen readers (`ca-sr-only`) is clipped to 1px, but its text runs past the
	// clip in layout; measured through the button it put "Copy command" 3.5px from the right edge of the phone.
	it("gutter: a visually hidden label inside a control or a counter is not on screen", async () => {
		await page.viewport(375, 760);
		const sr = `position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap`;
		mount(
			`<main style="padding:16px 60px 16px 16px"><p style="display:flex;justify-content:flex-end"><button type="button" style="width:44px;height:44px;position:relative" data-testid="copy"><svg width="20" height="20" aria-hidden="true"></svg> <span style="${sr}">Copy command and paste it in a terminal</span></button></p><p style="text-align:right" data-testid="count">0/500<span style="${sr}">500 characters left before the limit</span></p></main>`
		);
		expect(await detect(window, { only: ["gutter"] })).toEqual([]);
		// A label a person does see is still measured: a button pushed past the start edge of a clipping header.
		mount(
			`<main style="padding:16px"><div style="display:flex;justify-content:flex-end;overflow:hidden;margin-inline:-14px"><button type="button" style="flex:none;width:380px;text-align:start;padding:0 6px"><span>Export</span> <span style="${sr}">as CSV</span></button></div></main>`
		);
		const [f, ...rest] = await detect(window, { only: ["gutter"] });
		expect(rest).toEqual([]);
		expect(f.message).toMatch(/left edge/);
	});

	// #1751: a hydration island (`astro-island`) is `display: contents` and has no box; the message measured it as
	// "a 0px box". The box the cause sits in is the first ancestor that generates one.
	it("sideways-scroll: the box named is the first ancestor with a box, not a display: contents wrapper", async () => {
		await page.viewport(390, 844);
		mount(
			`<main style="width:300px"><div style="display:contents"><nav style="width:520px;height:40px;background:#eee">Menu</nav></div></main>`
		);
		const [f] = await detect(window, { only: ["sideways-scroll"] });
		expect(f.message).toContain("nav:nth-of-type(1) is 520px wide in a 300px box");
	});

	// #1757: a selector four levels deep named eight buttons on a page of alike demos, so the one inspected was not the
	// one measured. A finding's selector names exactly one element: the one it measured.
	it("a finding's selector names one element, however alike the page's blocks are", async () => {
		await page.viewport(375, 760);
		const block = (pad: number) =>
			`<section><div><div><div><p style="padding:0 ${pad}px">Notes for this block</p></div></div></div></section>`;
		mount(`<main style="padding:0">${block(16)}${block(2)}</main>`);
		const [f, ...rest] = await detect(window, { only: ["gutter"] });
		expect(rest).toEqual([]);
		const hits = document.querySelectorAll(f.selector ?? "");
		expect(hits.length).toBe(1);
		expect(hits[0]).toBe(document.querySelectorAll("p")[1]);
	});

	it("raw-text: a short hex id (d1f21275) is an identifier, a word that is hex only by chance is not", async () => {
		await page.viewport(390, 844);
		mount(`<main><h1>d1f21275</h1><button>9f3a7c02b1</button></main>`);
		const found = await detect(window, { only: ["raw-text"] });
		expect(found.map((f) => f.message)).toEqual([
			'"d1f21275" looks like an internal identifier',
			'"9f3a7c02b1" looks like an internal identifier',
		]);
		mount(`<main><h1>deadbeef</h1><button>12345678</button><button>Facade</button></main>`);
		expect(await detect(window, { only: ["raw-text"] })).toEqual([]);
	});

	it("an element is named by its selector and rect", async () => {
		await page.viewport(390, 844);
		mount(failOf("raw-text"));
		const f = await detect(window, { only: ["raw-text"] });
		expect(f.map((x) => x.selector)).toContain(
			"body:nth-of-type(1) > main:nth-of-type(1) > h1:nth-of-type(1)"
		);
		expect(f[0].rect?.width).toBeGreaterThan(0);
	});
});

describe("clean pages give nothing", () => {
	const CLEAN = `<style>header{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #ddd}nav a{margin-left:12px}.hero{padding:48px 16px;background:#eef}.hero h1{margin:0 0 8px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;padding:16px}.card{border:1px solid #ccc;border-radius:8px;padding:16px}form{padding:16px;display:grid;gap:12px;max-width:480px}.actions{display:flex;gap:8px}.btn-primary{background:#06c;color:#fff;border:0;padding:8px 16px}footer{padding:24px 16px;background:#222;color:#eee}.img{display:block;width:100%;height:160px;background:#ccd}</style>
<header><strong>Acme</strong><nav><a href="#a">Docs</a><a href="#b">Pricing</a></nav></header>
<section class="hero"><h1>Ship faster</h1><p>Everything your team needs.</p><button class="btn-primary">Get started</button> <button>Learn more</button></section>
<div class="cards"><div class="card"><div class="img"></div><h3>Fast</h3><p>Quick builds.</p></div><div class="card"><div class="img"></div><h3>Safe</h3><p>Checked.</p></div><div class="card"><div class="img"></div><h3>Simple</h3><p>Boring.</p></div></div>
<form><label>Email <input type="email"></label><label>Message <textarea></textarea></label><div class="actions"><button class="btn-primary" type="submit">Send</button><button type="button">Cancel</button></div></form>
<footer><p>© Acme</p></footer>`;

	for (const [w, h] of [
		[390, 844],
		[1440, 900],
	] as const)
		it(`a realistic marketing page at ${w}px`, async () => {
			await page.viewport(w, h);
			mount(CLEAN);
			expect(await detect(window)).toEqual([]);
		});

	for (const [w, h] of [
		[390, 844],
		[1440, 900],
	] as const)
		it(`a page of kit components at ${w}px`, async () => {
			await page.viewport(w, h);
			render(DetectorsKit);
			expect(await detect(window)).toEqual([]);
		});
});

describe("the recipes of the Finish page give nothing", () => {
	const FINISH = [
		"tight-stack",
		"edge-mismatch",
		"truncated-with-room",
		"raw-text",
		"action-hierarchy",
		"status-as-action",
		"sibling-overlap",
		"gutter",
	];
	for (const [name, Recipe] of [
		["filter sheet", FinishSheet],
		["record header", FinishRecord],
	] as const)
		for (const [w, h] of [
			[390, 844],
			[1440, 900],
		] as const)
			it(`${name} at ${w}px`, async () => {
				await page.viewport(w, h);
				await render(Recipe);
				// An open modal on a bare page is an empty band behind it and closes on activation: the
				// finish rules are what is checked here.
				expect(await detect(window, { only: FINISH })).toEqual([]);
			});
});

describe("detect()", () => {
	it("rejects a detector it does not know", async () => {
		await expect(detect(window, { only: ["nope"] })).rejects.toThrow("unknown detector: nope");
	});

	it("takes a Playwright-like page: anything with evaluate and a keyboard", async () => {
		await page.viewport(390, 844);
		mount(failOf("empty-band"));
		const pressed: string[] = [];
		const fake = {
			evaluate: (fn: (a: never) => unknown, arg?: unknown) => Promise.resolve(fn(arg as never)),
			keyboard: { press: async (k: string) => void pressed.push(k) },
		};
		expect(await detect(fake)).toEqual(await detect(window));
		mount(failOf("focus-after-tap"));
		await detect(fake, { only: ["focus-after-tap"] });
		expect(pressed).toEqual(["Enter"]);
	});

	it("leaves no marker behind", async () => {
		await page.viewport(390, 844);
		mount(failOf("focus-after-tap"));
		await detect(window);
		expect(document.querySelector("[data-ca-tap]")).toBeNull();
	});

	it("gutter: text clipped away by a horizontal scroller is not on screen (a peeking carousel)", async () => {
		await page.viewport(390, 844);
		mount(
			`<main><div style="overflow-x:auto;margin:0 16px;display:flex;gap:8px" data-testid="track"><p style="flex:none;width:100%;margin:0">First slide, fully shown.</p><p style="flex:none;width:100%;margin:0">Second slide, clipped by the track.</p></div></main>`
		);
		expect(
			(await detect(window, { only: ["gutter"] })).filter((f) => f.severity === "error")
		).toEqual([]);
	});

	it("gutter: a strip's touch padding is not its edge (a ScrollRow in a padded page)", async () => {
		await page.viewport(390, 844);
		// 20px page gutter; the strip reserves 12px of hit room with padding and cancels it with a negative margin.
		mount(
			`<main style="padding:0 20px"><div style="overflow-x:auto;padding:12px;margin:-12px"><div style="display:flex;gap:8px;width:max-content"><span style="flex:none;width:120px">Alpha group</span><span style="flex:none;width:120px">Beta group</span><span style="flex:none;width:120px">Gamma group</span><span style="flex:none;width:120px">Delta group</span></div></div></main>`
		);
		expect(
			(await detect(window, { only: ["gutter"] })).filter((f) => f.severity === "error")
		).toEqual([]);
	});

	it("optical-center: an icon stacked above the label (a bottom-bar tab) is not a centred label", async () => {
		await page.viewport(390, 844);
		mount(
			`<main><nav><button type="button" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;height:56px;width:78px;padding:0;border:0;font:12px/1.2 system-ui"><svg width="22" height="22" aria-hidden="true"><rect width="22" height="22"/></svg><span>Main</span></button></nav></main>`
		);
		expect(await detect(window, { only: ["optical-center"] })).toEqual([]);
	});

	it("optical-center: a stacked icon and label pushed to the top of their control still fail", async () => {
		await page.viewport(390, 844);
		mount(
			`<main><nav><button type="button" style="display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;height:56px;width:78px;padding:0;border:0;font:12px/1.2 system-ui"><svg width="22" height="22" aria-hidden="true"><rect width="22" height="22"/></svg><span>Main</span></button></nav></main>`
		);
		const found = await detect(window, { only: ["optical-center"] });
		expect(found.map((f) => f.detector)).toEqual(["optical-center"]);
	});

	it("gutter: a strip whose items start 4px from the screen still fails", async () => {
		await page.viewport(390, 844);
		mount(
			`<main style="padding:0 4px"><div style="overflow-x:auto;padding:0 0 8px"><div style="display:flex;gap:8px;width:max-content"><span style="flex:none;width:120px">Alpha group</span><span style="flex:none;width:120px">Beta group</span><span style="flex:none;width:120px">Gamma group</span><span style="flex:none;width:120px">Delta group</span></div></div></main>`
		);
		const errors = (await detect(window, { only: ["gutter"] })).filter(
			(f) => f.severity === "error"
		);
		expect(errors.length).toBeGreaterThan(0);
	});

	it("thresholds are options", async () => {
		await page.viewport(390, 844);
		mount(failOf("gutter"));
		expect(await detect(window, { gutterPx: 2 })).toEqual([]);
		expect(DEFAULTS.gutterPx).toBe(12);
	});
});

describe("cls (observeShifts)", () => {
	const w = window as unknown as { __caShifts?: unknown };
	afterEach(() => {
		w.__caShifts = undefined;
	});
	// Frames, not a clock: the observer's entries for a frame arrive within a few frames.
	const frames = async (n = 4) => {
		for (let i = 0; i < n; i++) {
			const { promise, resolve } = Promise.withResolvers<void>();
			requestAnimationFrame(() => resolve());
			await promise;
		}
	};
	const feed = (top: string) =>
		`<main><h1>Feed</h1></main><div id="slot">${top}</div><article data-testid="article" style="background:#eef;padding:16px;height:520px"><h2>Today</h2><p>The article fills most of the first screen.</p></article>`;

	it("a block that arrives late and pushes the article is an error that names it", async () => {
		await page.viewport(390, 844);
		observeShifts();
		mount(feed(""));
		await frames();
		(document.getElementById("slot") as HTMLElement).innerHTML =
			`<div style="height:260px;background:#fc0"></div>`;
		await expect.poll(() => detect(window, { only: ["cls"] }).then((f) => f.length)).toBe(1);
		const found = await detect(window, { only: ["cls"] });
		expect(found.map((f) => f.severity)).toEqual(["error"]);
		expect(found[0].selector).toContain("article");
		expect(found[0].message).toContain("layout shifted");
	});

	it("space reserved for it gives nothing", async () => {
		await page.viewport(390, 844);
		observeShifts();
		mount(feed(`<div style="height:260px"></div>`));
		await frames();
		(document.getElementById("slot") as HTMLElement).innerHTML =
			`<div style="height:260px;background:#fc0"></div>`;
		await frames();
		expect(await detect(window, { only: ["cls"] })).toEqual([]);
	});

	it("without observeShifts there is nothing to read", async () => {
		await page.viewport(390, 844);
		mount(feed(""));
		expect(await detect(window, { only: ["cls"] })).toEqual([]);
	});

	it("observeShifts runs from its own source, as page.addInitScript ships it", () => {
		const shipped = new Function(`return (${observeShifts.toString()})`)() as typeof observeShifts;
		expect(() => shipped()).not.toThrow();
	});
});
