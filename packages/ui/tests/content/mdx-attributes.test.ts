import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * #462: MDX JSX attributes have no escapes, so `description="… \"x\" …"` ends the string early and
 * the site build fails (`Unexpected character after <`). `astro check` in validate does not compile
 * MDX the way the build does, so this guard runs in the unit suite.
 */
const DOCS = fileURLToPath(new URL("../../../../site/src/content/docs/", import.meta.url));
const files = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".mdx") ? [join(dir, e.name)] : []
	);

describe("MDX JSX attributes (#462)", () => {
	it("never use a backslash-escaped quote inside a double-quoted attribute", () => {
		const bad: string[] = [];
		for (const f of files(DOCS)) {
			let fence = false;
			readFileSync(f, "utf8")
				.split("\n")
				.forEach((line, i) => {
					if (line.trimStart().startsWith("```")) fence = !fence;
					if (!fence && /^\s*</.test(line) && /\w+="(?:[^"\\]|\\.)*\\"/.test(line))
						bad.push(`${f.slice(DOCS.length)}:${i + 1}`);
				});
		}
		expect(bad).toEqual([]);
	});

	it("never leave an HTML-like tag open in prose or a table cell (#1547)", () => {
		// `"Archive <title>"` in a table cell is JSX to MDX: the build stops at "Expected a closing tag for
		// <title>". Text that shows a tag goes in a code span; a real element closes on its own line.
		const bad: string[] = [];
		for (const f of files(DOCS)) {
			let fence = false;
			readFileSync(f, "utf8")
				.split("\n")
				.forEach((line, i) => {
					if (line.trimStart().startsWith("```")) fence = !fence;
					if (fence || /^\s*(<|import |export |\{)/.test(line)) return;
					const text = line.replace(/`[^`]*`/g, "");
					for (const m of text.matchAll(/<([a-z][a-z0-9-]*)(?:\s[^<>]*)?>/g)) {
						const tag = m[1] as string;
						if (m[0].endsWith("/>") || VOID.has(tag)) continue;
						if (!text.includes(`</${tag}>`)) bad.push(`${f.slice(DOCS.length)}:${i + 1} <${tag}>`);
					}
				});
		}
		expect(bad).toEqual([]);
	});
});

const VOID = new Set(["br", "hr", "img", "input", "wbr", "source", "meta", "link"]);
