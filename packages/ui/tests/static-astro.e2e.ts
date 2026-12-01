import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { build } from "astro";
import type { Server } from "bun";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright";

// #753, #754, #755: marketing pages with no hydration. An Astro site (no Svelte integration, no `caUI`) renders
// every block of `@codeatlasdev/ui/static`; the HTML must hold no <script> and no island, and the header,
// the FAQ and the form must work in a browser with JavaScript turned OFF. The `enhanced` page adds the
// optional scripts and proves Escape, click-outside, the video player and the form messages.

const PKG = join(import.meta.dir, "..");
const STATIC = join(PKG, "src/lib/static/index.ts");
const GLOBAL_CSS = join(PKG, "src/lib/styles/global.css");
const STATIC_CSS = join(PKG, "src/lib/styles/static.css");
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core"), "utf8");

const MOBILE = { width: 390, height: 800 };
const DESKTOP = { width: 1280, height: 900 };

let browser: Browser;
let root = "";
let dist = "";
let server: Server<unknown>;
let url = "";

const BLOCKS = `import { actions, cardGrid, contactCards, faq, formCheckbox, formField, gallery, hero, logoGrid, raw, siteFooter, siteHeader, staticForm, teamGrid, videoFacade } from ${JSON.stringify(STATIC)};
const pic = (n) => ({ src: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#9ab"/></svg>'), width: 800, height: 600 });
export const header = siteHeader({
	brand: { name: "Acme Travel" },
	nav: [
		{ label: "Home", href: "/", current: true },
		{ label: "Trips", items: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ label: "Trip " + n, href: "/trip-" + n, description: "Seven days" })) },
		{ label: "Company", items: [{ label: "Team", href: "/team" }, { label: "Contact", href: "/contact" }] },
		{ label: "Blog", href: "/blog" },
	],
	actions: [{ label: "Book now", href: "/book" }],
});
export const body = [
	hero({ title: "See the coast", tag: "Summer", text: "Small groups, local guides.", image: { ...pic(0), alt: "" }, actions: [{ label: "Plan a trip", href: "/plan" }, { label: "Call us", href: "tel:+551355550000" }], highlights: [{ value: "20", label: "years" }, { label: "Family owned" }] }),
	cardGrid({ headingLevel: 2, items: [1, 2, 3].map((n) => ({ title: "Service " + n, text: "What it is.", href: "/s/" + n, image: { ...pic(n), alt: "" } })) }),
	teamGrid({ headingLevel: 2, members: [{ name: "Ana Souza", role: "Guide", city: "Santos", photo: pic(1), links: [{ label: "Ana on LinkedIn", href: "https://linkedin.test/ana", external: true }] }, { name: "Beto Lima", role: "Driver", city: "Recife", photo: pic(2) }] }),
	logoGrid({ items: [{ name: "Acme Air", logo: pic(1), href: "https://air.test" }, { name: "Zed Hotels", logo: pic(2), text: "Partner since 2010" }] }),
	gallery({ images: [{ ...pic(1), alt: "Beach at dawn", caption: "Dawn" }, { ...pic(2), alt: "Old town" }, { ...pic(3), alt: "Market" }] }),
	contactCards({ headingLevel: 2, items: [{ title: "Santos", address: ["Rua A, 10", "Santos, SP"], phone: "+55 13 5555-0000", email: "santos@acme.test" }] }),
	faq({ exclusive: "faq", items: [{ question: "Can I cancel?", answer: "Yes, up to 7 days before.", open: false }, { question: "Do you take cards?", answer: raw("<p>Yes.</p>") }] }),
	videoFacade({ provider: "youtube", id: "abc_123", title: "Our coast", poster: { ...pic(1), alt: "" } }),
	staticForm({ action: "/api/lead", label: "Contact", fields: [formField({ name: "name", label: "Name", required: true, attrs: { autocomplete: "name" } }), formField({ name: "email", label: "Email", kind: "email", required: true }), formField({ name: "phone", label: "Phone", kind: "tel", optional: true }), formField({ name: "msg", label: "Message", kind: "textarea" }), formCheckbox({ name: "ok", label: "I agree to be contacted", required: true })], submit: "Send" }),
].join("");
export const footer = siteFooter({ brand: { name: "Acme Travel", text: "Trips since 2004." }, columns: [{ title: "Company", links: [{ label: "About", href: "/about" }] }, { title: "Help", links: [{ label: "FAQ", href: "/faq" }] }], socials: [{ label: "Instagram", href: "https://i.test", external: true }], legal: "2026 Acme Travel" });
`;

const PAGE = (script: string) => `---
import "${GLOBAL_CSS}";
import "${STATIC_CSS}";
import { header, body, footer } from "../blocks.mjs";
---
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Acme</title></head>
<body><Fragment set:html={header} /><main id="main"><Fragment set:html={body} /></main><Fragment set:html={footer} />${script}</body></html>
`;

const ENHANCE = `<script>
import { enhanceForm, enhanceSiteNav, enhanceVideoFacades } from ${JSON.stringify(STATIC)};
enhanceSiteNav();
enhanceVideoFacades();
const f = document.querySelector("form");
if (f) enhanceForm(f);
</script>`;

beforeAll(async () => {
	browser = await chromium.launch();
	root = mkdtempSync(join(PKG, ".astro-fixture-"));
	mkdirSync(join(root, "src/pages"), { recursive: true });
	writeFileSync(
		join(root, "astro.config.mjs"),
		`import { defineConfig } from "astro/config";
export default defineConfig({ devToolbar: { enabled: false }, build: { inlineStylesheets: "always" } });
`
	);
	writeFileSync(join(root, "src/blocks.mjs"), BLOCKS);
	writeFileSync(join(root, "src/pages/index.astro"), PAGE(""));
	writeFileSync(join(root, "src/pages/enhanced.astro"), PAGE(ENHANCE));
	await build({ root, logLevel: "silent" });
	dist = join(root, "dist");
	server = Bun.serve({
		port: 0,
		async fetch(req) {
			let p = new URL(req.url).pathname;
			if (p.endsWith("/")) p += "index.html";
			if (!p.includes(".")) p += "/index.html";
			const f = Bun.file(join(dist, p));
			return (await f.exists()) ? new Response(f) : new Response("nf", { status: 404 });
		},
	});
	url = `http://localhost:${server.port}`;
}, 180_000);

afterAll(async () => {
	await browser?.close();
	server?.stop(true);
	if (root) rmSync(root, { recursive: true, force: true });
});

const noJs = (viewport = MOBILE) => browser.newContext({ javaScriptEnabled: false, viewport });
const withJs = (viewport = MOBILE) => browser.newContext({ viewport });

async function axe(page: Page, state: string) {
	await page.addScriptTag({ content: axeSource });
	const v = await page.evaluate(async () => {
		// biome-ignore lint/suspicious/noExplicitAny: axe is injected
		const r = await (window as any).axe.run(document, { resultTypes: ["violations"] });
		// biome-ignore lint/suspicious/noExplicitAny: axe result
		return r.violations.map(
			(x: any) => `${x.id}: ${x.nodes.map((n: any) => n.target.join(" ")).join(" | ")}`
		);
	});
	expect(v, `axe violations, ${state}`).toEqual([]);
}

async function open(ctx: BrowserContext, path: string) {
	const page = await ctx.newPage();
	await page.goto(`${url}${path}`);
	return page;
}

const toggle = (p: Page) => p.locator(".ca-mk-nav__toggle");
const focused = (p: Page) => p.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

describe("the page ships no JavaScript (#753)", () => {
	it("the HTML has no <script>, no island and no hydration directive", () => {
		const html = readFileSync(join(dist, "index.html"), "utf8");
		expect(html).not.toMatch(/<script/i);
		expect(html).not.toContain("astro-island");
		expect(html).not.toContain("client:");
		expect(html).not.toMatch(/\son[a-z]+=/i);
		const blocks = [
			"ca-mk-hero",
			"ca-mk-cards",
			"ca-mk-team",
			"ca-mk-logos",
			"ca-mk-gallery",
			"ca-mk-contacts",
			"ca-mk-faq",
			"ca-mk-video",
			"ca-sform",
			"ca-mk-footer",
			"ca-mk-nav",
		];
		for (const b of blocks) expect(html, b).toContain(b);
	});

	it("without JavaScript the blocks render styled: one h1, no horizontal scroll, 3 columns of cards on desktop", async () => {
		const ctx = await noJs(DESKTOP);
		const page = await open(ctx, "/");
		expect(await page.locator("h1").count()).toBe(1);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
		const cols = await page
			.locator(".ca-mk-cards")
			.evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").length);
		expect(cols).toBe(3);
		await ctx.close();
	});
});

describe("the header works with JavaScript off (#754)", () => {
	it("phone: only the bar shows, the menu button opens the nav with the keyboard, rows are 44px tall", async () => {
		const ctx = await noJs();
		const page = await open(ctx, "/");
		expect(await page.getByRole("link", { name: "Company" }).count()).toBe(0);
		expect(await page.locator(".ca-mk-nav__panel").isVisible()).toBe(false);
		// Not merely hidden: nothing of the closed menu is in the layout tree (the audit flags overlap with the h1).
		expect(
			await page
				.locator(".ca-mk-nav__link")
				.first()
				.evaluate((e) => e.getClientRects().length)
		).toBe(0);

		await page.keyboard.press("Tab"); // brand
		await page.keyboard.press("Tab"); // menu button
		expect(await focused(page)).toBe("Menu");
		await page.keyboard.press("Enter");
		expect(await page.locator(".ca-mk-nav__panel").isVisible()).toBe(true);

		await page.keyboard.press("Tab");
		expect(await focused(page)).toBe("Home");
		for (const row of await page.locator(".ca-mk-nav__panel > ul > li > .ca-mk-nav__link").all())
			expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);

		await page.keyboard.press("Tab");
		expect(await focused(page)).toBe("Trips");
		await page.keyboard.press("Space");
		expect(await page.getByRole("link", { name: "Trip 9" }).isVisible()).toBe(true);
		await page.keyboard.press("Tab");
		expect(await focused(page)).toContain("Trip 1");
		await ctx.close();
	});

	it("phone: opening a group closes the other (native exclusive accordion)", async () => {
		const ctx = await noJs();
		const page = await open(ctx, "/");
		await toggle(page).click();
		await page.locator("summary", { hasText: "Trips" }).click();
		await page.locator("summary", { hasText: "Company" }).click();
		expect(await page.getByRole("link", { name: "Trip 1" }).first().isVisible()).toBe(false);
		expect(await page.getByRole("link", { name: "Team" }).isVisible()).toBe(true);
		await ctx.close();
	});

	it("short landscape phone: the panel stays inside the screen and scrolls", async () => {
		const ctx = await noJs({ width: 740, height: 320 });
		const page = await open(ctx, "/");
		await toggle(page).click();
		await page.locator("summary", { hasText: "Trips" }).click();
		const panel = page.locator(".ca-mk-nav__panel");
		const m = await panel.evaluate((e) => ({
			over: e.scrollHeight > e.clientHeight,
			bottom: e.getBoundingClientRect().bottom,
			vh: innerHeight,
			overflowY: getComputedStyle(e).overflowY,
			contain: getComputedStyle(e).overscrollBehaviorY,
		}));
		expect(m.over).toBe(true);
		expect(m.bottom).toBeLessThanOrEqual(m.vh);
		expect(m.overflowY).toBe("auto");
		expect(m.contain).toBe("contain");
		await ctx.close();
	});

	it("desktop: the nav is there without a click, the button is gone, a dropdown opens from the keyboard", async () => {
		const ctx = await noJs(DESKTOP);
		const page = await open(ctx, "/");
		expect(await toggle(page).isVisible()).toBe(false);
		expect(await page.getByRole("link", { name: "Blog" }).isVisible()).toBe(true);
		expect(await page.getByRole("link", { name: "Trip 1" }).first().isVisible()).toBe(false);
		await page.keyboard.press("Tab"); // brand
		await page.keyboard.press("Tab"); // Home
		await page.keyboard.press("Tab"); // Trips
		expect(await focused(page)).toBe("Trips");
		await page.keyboard.press("Enter");
		const first = page.getByRole("link", { name: "Trip 1" }).first();
		expect(await first.isVisible()).toBe(true);
		const box = await first.boundingBox();
		expect(box?.y).toBeGreaterThan(0);
		await page.keyboard.press("Tab");
		expect(await focused(page)).toContain("Trip 1");
		await ctx.close();
	});
});

describe("the FAQ and the form work with JavaScript off (#753, #755)", () => {
	it("a question opens with Enter and the exclusive one closes its sibling", async () => {
		const ctx = await noJs();
		const page = await open(ctx, "/");
		const q1 = page.getByText("Can I cancel?");
		const q2 = page.getByText("Do you take cards?");
		await q1.focus();
		await page.keyboard.press("Enter");
		expect(await page.getByText("Yes, up to 7 days before.").isVisible()).toBe(true);
		await q2.click();
		expect(await page.getByText("Yes, up to 7 days before.").isVisible()).toBe(false);
		await ctx.close();
	});

	it("the form is styled for touch and the browser validates before it posts", async () => {
		const ctx = await noJs();
		const page = await open(ctx, "/");
		const email = page.getByLabel("Email");
		const m = await email.evaluate((e) => ({
			h: e.getBoundingClientRect().height,
			fs: parseFloat(getComputedStyle(e).fontSize),
			type: e.getAttribute("type"),
			mode: e.getAttribute("inputmode"),
		}));
		expect(m.h).toBeGreaterThanOrEqual(44);
		expect(m.fs).toBeGreaterThanOrEqual(16);
		expect(m).toMatchObject({ type: "email", mode: "email" });
		expect((await page.locator(".ca-sform__submit").boundingBox())?.height).toBeGreaterThanOrEqual(
			44
		);
		const box = await page.locator(".ca-sform__check").boundingBox();
		expect(box?.width).toBeGreaterThanOrEqual(24);
		await page.getByRole("button", { name: "Send" }).click();
		expect(page.url()).toBe(`${url}/`);
		expect(await page.locator("input:invalid").count()).toBeGreaterThan(0);
		await ctx.close();
	});

	it("the video facade is a link to the video", async () => {
		const ctx = await noJs();
		const page = await open(ctx, "/");
		expect(
			await page.getByRole("link", { name: "Play video: Our coast" }).getAttribute("href")
		).toBe("https://www.youtube.com/watch?v=abc_123");
		await ctx.close();
	});
});

describe("the optional scripts add Escape, click-outside, the player and the messages (#754, #755)", () => {
	it("desktop: Escape closes the dropdown and focus returns to its trigger; a click outside closes it", async () => {
		const ctx = await withJs(DESKTOP);
		const page = await open(ctx, "/enhanced/");
		const trips = page.locator("summary", { hasText: "Trips" });
		await trips.click();
		expect(await page.getByRole("link", { name: "Trip 1" }).first().isVisible()).toBe(true);
		await page.keyboard.press("Escape");
		expect(await page.getByRole("link", { name: "Trip 1" }).first().isVisible()).toBe(false);
		expect(await focused(page)).toBe("Trips");
		await trips.click();
		await page.locator("h1").click();
		expect(await page.getByRole("link", { name: "Trip 1" }).first().isVisible()).toBe(false);
		await ctx.close();
	});

	it("phone: Escape closes the menu and focuses its button; a tap outside closes it", async () => {
		const ctx = await withJs();
		const page = await open(ctx, "/enhanced/");
		await toggle(page).click();
		expect(await page.locator(".ca-mk-nav__panel").isVisible()).toBe(true);
		await page.keyboard.press("Escape");
		expect(await page.locator(".ca-mk-nav__panel").isVisible()).toBe(false);
		expect(await focused(page)).toBe("Menu");
		await toggle(page).click();
		await page.mouse.click(MOBILE.width - 5, MOBILE.height - 5);
		expect(await page.locator(".ca-mk-nav__panel").isVisible()).toBe(false);
		await ctx.close();
	});

	it("a click on the video poster puts the player in", async () => {
		const ctx = await withJs();
		const page = await open(ctx, "/enhanced/");
		await page.route(/youtube|ytimg/, (r) => r.abort());
		await page.locator(".ca-mk-video__link").click();
		const src = await page.locator("iframe.ca-mk-video__frame").getAttribute("src");
		expect(src).toContain("youtube-nocookie.com/embed/abc_123");
		await ctx.close();
	});

	it("an empty submit shows one message per field, focuses the first and announces the count", async () => {
		const ctx = await withJs();
		const page = await open(ctx, "/enhanced/");
		await page.getByRole("button", { name: "Send" }).click();
		expect(await page.locator(".ca-sform__error").count()).toBe(3);
		expect(await focused(page)).toBe("");
		expect(await page.evaluate(() => document.activeElement?.id)).toBe("f-name");
		expect(await page.locator("[data-ca-form-status]").textContent()).toBe(
			"Fix 3 fields to continue"
		);
		expect(await page.locator("[data-ca-form-status]").getAttribute("role")).toBeNull();
		// `announce()` fills its region on the next frame: wait for the text, not for a time.
		await page.waitForFunction(
			() =>
				document.querySelector('[data-ca-announcer="assertive"]')?.textContent ===
				"Fix 3 fields to continue"
		);
		await axe(page, "form with errors");
		await ctx.close();
	});
});

describe("no accessibility violations in any state (#753, #754, #755)", () => {
	for (const [name, viewport] of [
		["phone", MOBILE],
		["desktop", DESKTOP],
	] as const)
		it(`${name}: closed, menu open, dropdown open`, async () => {
			const ctx = await withJs(viewport);
			const page = await open(ctx, "/");
			await axe(page, `${name} closed`);
			if (name === "phone") await toggle(page).click();
			await axe(page, `${name} menu open`);
			await page.locator("summary", { hasText: "Trips" }).click();
			await axe(page, `${name} dropdown open`);
			await ctx.close();
		});
});
