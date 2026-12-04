import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { fullDoc } from "../../../tests/content-fixtures";
import { pdfWords } from "../../../tests/pdf-text";
import { content } from "../i18n/groups/content";
import Harness from "./BlockRenderer.test.svelte";
import { type Block, blockText, contentBlocks } from "./blocks";
import { renderBlocksToPdf } from "./pdf";

// #1189: the page a reader sees. Same text as the PDF, never HTML from a field.
/**
 * Text in document order, as a reader gets it: a text node continues the word before it unless a block-level
 * element (paragraph, heading, cell, caption) sits between them. An image reads as its alt text.
 */
function words(root: Element): string[] {
	let out = "";
	const walk = (n: Node) => {
		if (n.nodeType === Node.TEXT_NODE) out += n.textContent ?? "";
		else if (n instanceof HTMLImageElement) out += ` ${n.alt} `;
		else if (n instanceof Element) {
			const block = getComputedStyle(n).display !== "inline";
			if (block) out += " ";
			n.childNodes.forEach(walk);
			if (block) out += " ";
		}
	};
	walk(root);
	return out.split(/\s+/).filter(Boolean);
}

describe("BlockRenderer (#1189)", () => {
	it("draws the 13 types with the words blockText gives, in the same order as the PDF", async () => {
		const doc = fullDoc();
		const screen = await render(Harness, { blocks: doc });
		const expected = doc
			.flatMap((b) => blockText(b, contentBlocks, { callout: content.en.callout }))
			.join(" ")
			.split(/\s+/)
			.filter(Boolean);
		expect(words(screen.container.querySelector(".ca-blocks") as Element)).toEqual(expected);
		expect(pdfWords(renderBlocksToPdf(doc))).toEqual(expected);
	});

	it("shows inline html as text and gives no href to a script link", async () => {
		const doc: Block[] = [
			{
				id: "p",
				type: "paragraph",
				text: "<script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1)) [ok](https://a.test)",
			},
		];
		const screen = await render(Harness, { blocks: doc });
		const root = screen.container.querySelector(".ca-blocks") as HTMLElement;
		expect(root.querySelector("script")).toBeNull();
		expect(root.querySelector("img")).toBeNull();
		expect(root.textContent).toContain("<script>alert(1)</script>");
		expect(root.textContent).toContain("<img src=x onerror=alert(1)>");
		const links = [...root.querySelectorAll("a")];
		expect(links.map((a) => a.getAttribute("href"))).toEqual([null, "https://a.test"].slice(1));
		expect(links[0].getAttribute("rel")).toBe("noopener noreferrer nofollow");
	});

	it("an image address that is not http(s) or relative draws no image, only its alt text", async () => {
		const doc: Block[] = [
			{ id: "i", type: "image", src: "javascript:alert(1)", alt: "Foto do painel", caption: "" },
		];
		const screen = await render(Harness, { blocks: doc });
		expect(screen.container.querySelector("img")).toBeNull();
		await expect.element(screen.getByText("Foto do painel")).toBeInTheDocument();
	});

	it("headingStart moves the heading levels", async () => {
		const doc: Block[] = [
			{ id: "a", type: "heading", level: "2", text: "A" },
			{ id: "b", type: "heading", level: "3", text: "B" },
		];
		const screen = await render(Harness, { blocks: doc, headingStart: 3 });
		expect(screen.container.querySelector("h3")?.textContent).toBe("A");
		expect(screen.container.querySelector("h4")?.textContent).toBe("B");
	});

	it("a block of an unknown type goes to the fallback snippet", async () => {
		const screen = await render(Harness, { blocks: [{ id: "z", type: "banner" }] });
		await expect.element(screen.getByTestId("fallback")).toHaveTextContent("custom banner");
	});

	it("has no accessibility violations with the 13 types", async () => {
		const screen = await render(Harness, { blocks: fullDoc() });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
