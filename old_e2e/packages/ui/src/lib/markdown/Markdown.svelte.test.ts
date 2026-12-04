import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import HtmlContent from "./HtmlContent.svelte";
import Harness from "./Markdown.test.svelte";

// #1126: Markdown never puts source HTML in the page, links get a safe href, a streaming reply shows its
// finished shape from the first chunk, and a new chunk redraws only the last block.
const root = (c: HTMLElement) => q(c, ".ca-markdown");

afterEach(() => vi.restoreAllMocks());

describe("Markdown safety (#1126)", () => {
	it("a script tag and an image handler are text, not elements", async () => {
		const screen = await render(Harness, {
			source:
				'before <script>window.__pwn = 1</script> <img src=x onerror="window.__pwn = 2"> after',
		});
		const r = root(screen.container as HTMLElement);
		expect(r.querySelector("script, img")).toBeNull();
		expect(r.textContent).toContain("<script>window.__pwn = 1</script>");
		expect((window as unknown as { __pwn?: number }).__pwn).toBeUndefined();
	});

	it("javascript:, data: and vbscript: links never reach an href", async () => {
		const screen = await render(Harness, {
			source:
				"[a](javascript:alert(1)) [b](data:text/html,x) [c](vbscript:x) [d](JaVaScRiPt:alert(1)) <javascript:alert(1)>",
		});
		const r = root(screen.container as HTMLElement);
		expect(r.querySelectorAll("a")).toHaveLength(0);
		expect(r.innerHTML).not.toMatch(/href\s*=/i);
		expect(r.textContent).toContain("a b c d");
	});

	it("an external link opens in a new tab with noopener noreferrer nofollow; a relative one does not", async () => {
		const screen = await render(Harness, {
			source: "[out](https://x.test/a) [in](/docs) [mail](mailto:a@x.test)",
		});
		const [out, rel, mail] = [...root(screen.container as HTMLElement).querySelectorAll("a")];
		expect(out.getAttribute("href")).toBe("https://x.test/a");
		expect(out.getAttribute("target")).toBe("_blank");
		expect(out.getAttribute("rel")).toBe("noopener noreferrer nofollow");
		expect(rel.getAttribute("href")).toBe("/docs");
		expect(rel.hasAttribute("target")).toBe(false);
		expect(rel.hasAttribute("rel")).toBe(false);
		expect(mail.getAttribute("href")).toBe("mailto:a@x.test");
	});

	it("an image is not rendered", async () => {
		const screen = await render(Harness, { source: "![tracker](https://x.test/p.png)" });
		const r = root(screen.container as HTMLElement);
		expect(r.querySelector("img, picture, svg")).toBeNull();
		expect(r.textContent?.trim()).toBe("tracker");
	});
});

describe("Markdown rendering (#1126)", () => {
	const doc = [
		"# Title",
		"",
		"A **bold** and *soft* line with `code` and a [link](https://x.test).",
		"",
		"- one",
		"- two",
		"",
		"1. first",
		"2. second",
		"",
		"> a quote",
		"",
		"| Name | Qty |",
		"|:-----|----:|",
		"| Pix | 5 |",
		"",
		"```ts",
		"const a = 1;",
		"```",
		"",
		"---",
	].join("\n");

	it("draws headings from level 2, lists, a quote, a table and a code block", async () => {
		const screen = await render(Harness, { source: doc });
		const r = root(screen.container as HTMLElement);
		expect(q(r, "h2").textContent).toBe("Title");
		expect(r.querySelectorAll("ul > li")).toHaveLength(2);
		expect(r.querySelectorAll("ol > li")).toHaveLength(2);
		expect(q(r, "blockquote").textContent).toContain("a quote");
		expect(q(r, "th").textContent).toBe("Name");
		expect(q(r, "td[data-align='right']").textContent).toBe("5");
		expect(q(r, ".ca-code-snippet__lang").textContent).toBe("ts");
		expect(r.querySelector("hr")).not.toBeNull();
		expect(q(r, "strong").textContent).toBe("bold");
	});

	it("passes axe with every block kind", async () => {
		const screen = await render(Harness, { source: doc });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a wide table scrolls inside its wrapper, not the page", async () => {
		await page.viewport(360, 800);
		const cols = Array.from({ length: 12 }, (_, i) => `Column ${i}`);
		const source = `| ${cols.join(" | ")} |\n|${cols.map(() => "---").join("|")}|\n| ${cols.map(() => "value").join(" | ")} |`;
		const screen = await render(Harness, { source });
		const wrap = q(screen.container as HTMLElement, ".ca-table-wrap");
		expect(wrap.scrollWidth).toBeGreaterThan(wrap.clientWidth);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
		expect(wrap.getAttribute("tabindex")).toBe("0");
	});
});

describe("Markdown streaming (#1126)", () => {
	it("a code fence is a code block from the first chunk, and the block never moves", async () => {
		const chunks = ["```", "```ts", "```ts\ncon", "```ts\nconst a", "```ts\nconst a = 1;\n```"];
		const screen = await render(Harness, { source: chunks[0], streaming: true });
		const r = root(screen.container as HTMLElement);
		const top: number[] = [];
		for (const c of chunks) {
			await screen.rerender({ source: c, streaming: true });
			const block = q(r, ".ca-code-snippet");
			top.push(Math.round(block.getBoundingClientRect().top));
			expect(r.querySelector(".ca-code-snippet")).not.toBeNull();
		}
		expect(new Set(top).size).toBe(1);
		expect(r.textContent).not.toContain("```");
	});

	it("an open ** shows bold without raw asterisks, and the busy flag follows streaming", async () => {
		const screen = await render(Harness, { source: "this is **abc", streaming: true });
		const r = root(screen.container as HTMLElement);
		expect(q(r, "strong").textContent).toBe("abc");
		expect(r.textContent).not.toContain("*");
		expect(r.getAttribute("aria-busy")).toBe("true");
		await screen.rerender({ source: "this is **abc**", streaming: false });
		expect(r.hasAttribute("aria-busy")).toBe(false);
	});

	it("a half-written link shows its label and no href", async () => {
		const screen = await render(Harness, {
			source: "see [the docs](https://x.te",
			streaming: true,
		});
		const r = root(screen.container as HTMLElement);
		expect(r.querySelector("a")).toBeNull();
		expect(r.textContent).toContain("the docs");
		expect(r.textContent).not.toContain("](");
	});

	it("a new chunk re-renders only the last block", async () => {
		const first = Array.from({ length: 40 }, (_, i) => `Paragraph ${i} with **bold** text.`).join(
			"\n\n"
		);
		const screen = await render(Harness, { source: `${first}\n\nlast one`, streaming: true });
		const r = root(screen.container as HTMLElement);
		const before = [...r.querySelectorAll("p")];
		expect(before).toHaveLength(41);
		const marked = new Set<Element>();
		const mo = new MutationObserver((records) => {
			for (const m of records)
				marked.add(m.target instanceof Element ? m.target : (m.target.parentElement as Element));
		});
		mo.observe(r, { subtree: true, childList: true, characterData: true, attributes: true });
		await screen.rerender({ source: `${first}\n\nlast one grows`, streaming: true });
		await new Promise((res) => requestAnimationFrame(() => res(null)));
		mo.disconnect();
		expect([...r.querySelectorAll("p")].slice(0, 40)).toEqual(before.slice(0, 40));
		expect(r.querySelectorAll("p")[40].textContent).toBe("last one grows");
		const touched = [...marked].filter((el) => before.slice(0, 40).some((p) => p.contains(el)));
		expect(touched).toEqual([]);
	});
});

describe("HtmlContent (#1126)", () => {
	it("renders trusted HTML in the prose style", async () => {
		const screen = await render(HtmlContent, {
			html: "<h2>Note</h2><p>Hello <strong>you</strong></p>",
		});
		const r = q(screen.container as HTMLElement, ".ca-html-content");
		expect(r.classList.contains("ca-prose")).toBe(true);
		expect(q(r, "h2").textContent).toBe("Note");
		expect(q(r, "strong").textContent).toBe("you");
	});

	it("a link that opens a tab gets noopener noreferrer, also after the html changes", async () => {
		const screen = await render(HtmlContent, {
			html: '<a href="https://x.test" target="_blank">x</a>',
		});
		const r = q(screen.container as HTMLElement, ".ca-html-content");
		await expect.poll(() => q(r, "a").getAttribute("rel")).toBe("noopener noreferrer");
		await screen.rerender({ html: '<a href="https://y.test" target="_blank" rel="author">y</a>' });
		await expect
			.poll(() => q(r, "a").getAttribute("rel")?.split(" ").sort().join(" "))
			.toBe("author noopener noreferrer");
	});

	it("passes axe", async () => {
		const screen = await render(HtmlContent, {
			html: "<h2>Note</h2><p>Hello</p><ul><li>a</li></ul>",
		});
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
