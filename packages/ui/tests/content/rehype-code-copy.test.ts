import { describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import { createSatteriMarkdownProcessor } from "../../../../site/node_modules/@astrojs/markdown-satteri/dist/index.js";
import { caCodeCopy } from "../../../../site/src/lib/rehype-code-copy.ts";

const { DOMParser } = new Window();

describe("caCodeCopy (#2801)", () => {
	it("puts a Copy button before each code block, which keeps the exact source", async () => {
		const source = 'const a = "<b>";\n\n\tif (a) go();';
		const processor = await createSatteriMarkdownProcessor({ hastPlugins: [caCodeCopy] });
		const { code } = await processor.render(
			`\`\`\`ts\n${source}\n\`\`\`\n\n- item\n\n  \`\`\`sh\n  ls\n  \`\`\`\n`
		);
		const doc = new DOMParser().parseFromString(code, "text/html");
		const bars = [...doc.querySelectorAll(".code-block__bar")];
		expect(bars.map((b) => b.nextElementSibling?.querySelector("code")?.textContent)).toEqual([
			source,
			"ls",
		]);
		expect(bars.every((b) => b.querySelector("button")?.textContent === "Copy")).toBe(true);
	});

	it("adds none to a file whose page does not load the script", async () => {
		const processor = await createSatteriMarkdownProcessor({ hastPlugins: [caCodeCopy] });
		const fileURL = new URL("file:///site/src/content/changelog/5.0.0.mdx");
		const { code } = await processor.render("```sh\nls\n```\n", { fileURL });
		expect(code).not.toContain("code-block__");
	});

	it("folds a long listing under its file name and line count, with the source kept", async () => {
		const long = [
			"// src/routes/+page.ts",
			...Array.from({ length: 50 }, (_, i) => `const a${i} = ${i};`),
		].join("\n");
		const processor = await createSatteriMarkdownProcessor({ hastPlugins: [caCodeCopy] });
		const { code } = await processor.render(`\`\`\`ts\n${long}\n\`\`\`\n\n\`\`\`sh\nls\n\`\`\`\n`);
		const doc = new DOMParser().parseFromString(code, "text/html");
		const folds = [...doc.querySelectorAll("details")];
		expect(folds.map((d) => d.querySelector("summary")?.textContent)).toEqual([
			"src/routes/+page.ts, 51 lines of ts",
		]);
		expect(folds[0]?.querySelector("pre code")?.textContent).toBe(long);
		expect(folds[0]?.querySelector(".code-block__bar")?.nextElementSibling?.tagName).toBe("PRE");
	});
});
