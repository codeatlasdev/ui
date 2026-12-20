import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	REFLOW_WIDTH,
	VIEWPORT_SETS,
	VIEWPORTS,
	widthsOf,
} from "../../src/lib/testing/viewports.ts";

// #1692: every page that names the widths a check runs at names the set that check reads.
const ROOT = join(import.meta.dir, "../../../..");
const lineWith = (file: string, marker: string) => {
	const line = readFileSync(join(ROOT, file), "utf8")
		.split("\n")
		.find((l) => l.includes(marker));
	if (!line) throw new Error(`${file}: no line with ${marker}`);
	return line;
};
const widthsIn = (line: string) =>
	[...new Set([...line.matchAll(/\b(\d{3,4})\b/g)].map((m) => Number(m[1])))]
		.filter((n) => n >= 300 && n <= 2560)
		.sort((a, b) => a - b);
const sizesIn = (line: string) =>
	[...line.matchAll(/(\d{3,4})×(\d{3,4})/g)].map((m) => `${m[1]}x${m[2]}`).sort();
const sizesOf = (set: keyof typeof VIEWPORT_SETS) =>
	VIEWPORT_SETS[set].map((n) => `${VIEWPORTS[n].width}x${VIEWPORTS[n].height}`).sort();

const AUDIT = [REFLOW_WIDTH, ...widthsOf("audit")].sort((a, b) => a - b);

describe("viewport sets in the docs (#1692)", () => {
	for (const [file, marker] of [
		["site/src/content/docs/getting-started/ai-agents.mdx", "| `audit_screen` |"],
		["site/src/content/docs/getting-started/coverage.mdx", "A clean `audit`"],
		[".agents/skills/codeatlas-ui/playbooks/build-screen.md", "Run `audit_screen`"],
		[".agents/skills/codeatlas-ui/playbooks/critique.md", "pass: 0 findings at"],
		["packages/ui/src/cli/mcp/tools/checks.ts", "Render a running page and judge it"],
	])
		it(`${file} names the audit widths`, () => {
			expect(widthsIn(lineWith(file, marker))).toEqual(AUDIT);
		});

	it("layout-principles lists REFERENCE_VIEWPORTS as the composition set", () => {
		const line = lineWith(
			"site/src/content/docs/getting-started/layout-principles.mdx",
			"**Heights, not only widths.**"
		);
		expect(sizesIn(line)).toEqual(sizesOf("composition"));
	});

	it("release-audit's matrix row is the release set", () => {
		const line = lineWith("site/src/content/docs/concepts/release-audit.mdx", "| Viewport |");
		expect(sizesIn(line)).toEqual(sizesOf("release"));
	});
});
