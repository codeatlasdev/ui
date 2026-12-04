import { describe, expect, it, vi } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { contrast, rgba } from "../../../tests/contrast-probe";
import { touchTarget } from "../../../tests/touch-target";
import { expectNoA11yViolations } from "../testing/index.js";
import {
	type AuditFinding,
	type CaAudit,
	DEFAULT_DETECTORS,
	formatAudit,
	installAudit,
} from "./audit-client.js";

// #1584: the dev audit client in a real browser. One install per file (it is once per window, like in an app),
// so the tests below run in order on the same page.

const posts: { route: string; findings: AuditFinding[] }[] = [];
const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
	if (String(input).includes("/__ca/audit")) {
		posts.push(JSON.parse(String(init?.body)));
		return Promise.resolve(new Response(null, { status: 204 }));
	}
	return realFetch(input, init);
};

document.body.innerHTML = `<style>body{margin:0;padding:24px;font:16px/1.5 system-ui;color:#111;background:#fff}</style>
<main><h1 id="bad">user-profile-card</h1><p>Text for a person.</p><div id="more"></div></main>`;

const host = () => document.querySelector("ca-x-audit") as HTMLElement;
const shadow = () => host().shadowRoot as ShadowRoot;
const q = <T extends Element>(sel: string) => shadow().querySelector(sel) as T;
const audit = installAudit();

describe("dev audit client (#1584)", () => {
	it("installs window.__caAudit once and runs the detectors on the page", async () => {
		expect((window as unknown as { __caAudit: CaAudit }).__caAudit).toBe(audit);
		expect(installAudit()).toBe(audit);
		const seen: number[] = [];
		const stop = audit.subscribe((f) => seen.push(f.length));
		const found = await audit.run();
		stop();
		expect(found.map((f) => f.rule)).toEqual(["raw-text"]);
		expect(found[0]).toMatchObject({ severity: "error", selector: "#bad" });
		expect(found[0]?.fix.length).toBeGreaterThan(10);
		expect(found[0]?.measured).toContain("user-profile-card");
		expect(audit.findings()).toEqual(found);
		expect(seen).toEqual([1]);
	});

	it("the overlay is its own root and never a finding of its own", async () => {
		expect(host().parentElement).toBe(document.documentElement);
		expect(document.body.contains(host())).toBe(false);
		await audit.run({ only: ["raw-text", "tight-stack", "edge-mismatch", "truncated-with-room"] });
		expect(audit.findings().every((f) => !f.selector?.includes("ca-x-audit"))).toBe(true);
		expect(document.body.querySelectorAll("style").length).toBe(1);
	});

	it("reports the route and the findings to /__ca/audit", async () => {
		await audit.run();
		const last = posts.at(-1);
		expect(last?.route).toBe(window.location.pathname);
		expect(last?.findings.map((f) => f.rule)).toEqual(["raw-text"]);
	});

	it("the pill counts the findings and opens the panel with the rule's check, why and fix", async () => {
		const pill = q<HTMLButtonElement>(".pill");
		expect(pill.textContent).toBe("UI audit: 1 error, 0 warnings");
		expect(pill.getAttribute("aria-expanded")).toBe("false");
		expect(q<HTMLElement>(".panel").hidden).toBe(true);
		pill.click();
		expect(pill.getAttribute("aria-expanded")).toBe("true");
		const text = q<HTMLElement>(".panel").textContent ?? "";
		expect(text).toContain("raw-text");
		for (const k of ["Check", "Why", "Fix"]) expect(text).toContain(k);
		expect(text).toContain(audit.findings()[0]?.fix);
	});

	it("outlines the element while a finding is hovered or focused, and not otherwise", () => {
		const li = q<HTMLElement>("li");
		const outline = q<HTMLElement>(".outline");
		expect(outline.hidden).toBe(true);
		li.dispatchEvent(new MouseEvent("mouseenter"));
		expect(outline.hidden).toBe(false);
		const r = (document.getElementById("bad") as HTMLElement).getBoundingClientRect();
		expect(Number.parseFloat(outline.style.width)).toBeCloseTo(r.width, 0);
		expect(Number.parseFloat(outline.style.top)).toBeCloseTo(r.top, 0);
		li.dispatchEvent(new MouseEvent("mouseleave"));
		expect(outline.hidden).toBe(true);
	});

	it("is axe clean, the page and the open panel; text contrast is measured here because axe cannot over a fixed overlay", async () => {
		expect(q<HTMLElement>(".panel").hidden).toBe(false);
		await expectNoA11yViolations(document);
		await expectNoA11yViolations(host());
		// axe answers "unable to determine" (incomplete) for text over a fixed layer in a shadow root, so the
		// WCAG 1.4.3 ratio is computed from the computed colours (all of them solid): 4.5 for every text.
		const bgOf = (el: Element) => {
			for (let n: Element | null = el; n; n = n.parentElement) {
				const c = rgba(getComputedStyle(n).backgroundColor);
				if (c[3] > 0) return c;
			}
			throw new Error("no solid background");
		};
		const texts = [...shadow().querySelectorAll("button,h2,p,span,strong,dt,dd,code")].filter(
			(e) => e.textContent?.trim() && (e as HTMLElement).offsetParent !== null
		);
		expect(texts.length).toBeGreaterThan(8);
		for (const el of texts) {
			const ratio = contrast(rgba(getComputedStyle(el).color), bgOf(el));
			expect(ratio, `${el.tagName} "${el.textContent?.slice(0, 20)}"`).toBeGreaterThanOrEqual(4.5);
		}
	});

	it("works from the keyboard: Tab reaches every control, Escape closes and returns focus to the pill", async () => {
		q<HTMLButtonElement>(".pill").focus();
		const reached = new Set<string>();
		for (let i = 0; i < 8; i++) {
			await userEvent.tab();
			const a = shadow().activeElement;
			if (a) reached.add(a.textContent?.trim() ?? "");
		}
		for (const name of ["Run again", "Copy for the agent", "Close", "raw-text"])
			expect(
				[...reached].some((r) => r.includes(name)),
				name
			).toBe(true);
		// focusing a finding outlines it (keyboard parity with hover)
		q<HTMLButtonElement>(".row").focus();
		expect(q<HTMLElement>(".outline").hidden).toBe(false);
		await userEvent.keyboard("{Escape}");
		expect(q<HTMLElement>(".panel").hidden).toBe(true);
		expect(q<HTMLElement>(".outline").hidden).toBe(true);
		expect(shadow().activeElement).toBe(q(".pill"));
		await userEvent.keyboard("{Enter}");
		expect(q<HTMLElement>(".panel").hidden).toBe(false);
		q<HTMLButtonElement>(".pill").click();
	});

	it("copy() gives a compact block for the agent: route, rule, where, what, fix", async () => {
		let copied = "";
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: {
				writeText: (t: string) => {
					copied = t;
					return Promise.resolve();
				},
			},
		});
		const text = await audit.copy();
		expect(copied).toBe(text);
		expect(text).toContain(`codeatlas-ui audit ${window.location.pathname}`);
		expect(text).toContain("1 error, 0 warnings");
		expect(text).toContain("[error] raw-text");
		expect(text).toContain("found:");
		expect(text).toContain(`fix: ${audit.findings()[0]?.fix}`);
		expect(text.split("\n").length).toBe(4);
		expect(formatAudit([], { route: "/x" })).toBe("codeatlas-ui audit /x: no findings");
	});

	it("runs again by itself once the DOM settles (debounced), and the pill follows", async () => {
		const before = posts.length;
		(document.getElementById("more") as HTMLElement).innerHTML = "<h2>order_line_item</h2>";
		await vi.waitFor(() => expect(audit.findings().length).toBe(2), { timeout: 8000 });
		expect(q(".pill").textContent).toBe("UI audit: 2 errors, 0 warnings");
		expect(posts.length).toBeGreaterThan(before);
		(document.getElementById("more") as HTMLElement).innerHTML = "<h2>Order lines</h2>";
		await vi.waitFor(() => expect(audit.findings().length).toBe(1), { timeout: 8000 });
	});

	it("respects reduced motion: the panel animates only when the person has not asked for less", async () => {
		const panel = q<HTMLElement>(".panel");
		const open = () => {
			panel.hidden = true;
			panel.hidden = false;
			return getComputedStyle(panel).animationName;
		};
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
		});
		expect(open()).toBe("ca-x-audit-in");
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		expect(open()).toBe("none");
		await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	});

	it("on a phone: a badge above the bottom bars, a full-width sheet, and it moves to the other corner (#1731)", async () => {
		const root = document.documentElement;
		await page.viewport(375, 667);
		root.style.setProperty("--ca-float-bottom", "64px");
		try {
			const pill = q<HTMLButtonElement>(".pill");
			// The motion test above shows the panel by hand; start closed.
			if (!q<HTMLElement>(".panel").hidden) pill.click();
			const r = pill.getBoundingClientRect();
			// Above the 64px bar, a round target of the touch-target token, not a 200px phrase over the content.
			expect(r.bottom).toBeLessThanOrEqual(window.innerHeight - 64);
			expect(r.width).toBeCloseTo(touchTarget(), 0);
			expect(r.right).toBeGreaterThan(window.innerWidth - 24);
			// The full count stays the button's name; the label only leaves the screen.
			expect(pill.textContent).toMatch(/^UI audit: \d+ errors?, \d+ warnings?$/);
			// The row beside the badge stays the page's: only the badge takes taps.
			expect(document.elementFromPoint(24, r.top + r.height / 2)).not.toBe(host());
			pill.click();
			const p = q<HTMLElement>(".panel").getBoundingClientRect();
			expect(p.width).toBeGreaterThanOrEqual(window.innerWidth - 32);
			expect(p.bottom).toBeLessThanOrEqual(window.innerHeight - 64);
			const side = q<HTMLButtonElement>(".side");
			expect(side.textContent).toBe("Move to the left");
			side.click();
			expect(pill.getBoundingClientRect().left).toBeLessThan(24);
			expect(localStorage.getItem("ca-audit-side")).toBe("left");
			expect(side.textContent).toBe("Move to the right");
			side.click();
			expect(pill.getBoundingClientRect().right).toBeGreaterThan(window.innerWidth - 24);
			expect(localStorage.getItem("ca-audit-side")).toBeNull();
			pill.click();
		} finally {
			root.style.removeProperty("--ca-float-bottom");
			await page.viewport(1280, 720);
		}
	});

	it("a clean page says what passed, where and when, not an empty box (#1731)", async () => {
		const bad = document.getElementById("bad") as HTMLElement;
		bad.textContent = "User profile";
		try {
			await audit.run();
			expect(audit.findings()).toEqual([]);
			const pill = q<HTMLButtonElement>(".pill");
			expect(pill.dataset.state).toBe("ok");
			pill.click();
			const empty = q<HTMLElement>(".empty");
			expect(empty.hidden).toBe(false);
			expect(empty.textContent).toContain("No findings");
			expect(empty.textContent).toContain(`${DEFAULT_DETECTORS.length} checks passed`);
			expect(q<HTMLElement>(".meta").textContent).toContain(
				`${window.innerWidth} × ${window.innerHeight}`
			);
			expect(q<HTMLElement>("h2").textContent).toBe("UI audit: no findings");
			pill.click();
		} finally {
			bad.textContent = "user-profile-card";
			await audit.run();
		}
		q<HTMLButtonElement>(".pill").click();
		expect(q<HTMLElement>(".empty").hidden).toBe(true);
		expect(q<HTMLElement>("h2").textContent).toBe("UI audit: 1 error, 0 warnings");
		q<HTMLButtonElement>(".pill").click();
	});

	it("a frame inside a page that already shows the audit draws no pill of its own", async () => {
		// An embed (a phone demo, a gallery thumbnail) would paint its pill over the parent's demo.
		const frame = document.createElement("iframe");
		frame.srcdoc = "<!doctype html><main><h1>Inbox</h1></main>";
		document.body.append(frame);
		await new Promise<void>((r) => frame.addEventListener("load", () => r(), { once: true }));
		const inner = frame.contentWindow as Window & typeof globalThis;
		const api = installAudit(inner);
		expect(typeof api.run).toBe("function");
		expect(inner.document.querySelector("ca-x-audit")).toBeNull();
		frame.remove();
	});
});
