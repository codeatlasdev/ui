import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appliedIndex, reachableSources } from "../../scripts/manifest/applied.ts";
import { componentCss, extractStyling, importedCss } from "../../scripts/manifest/styling.ts";

const dir = mkdtempSync(join(tmpdir(), "manifest-styling-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const put = (name: string, text: string) => writeFileSync(join(dir, name), text);

put(
	"shared.css",
	`.ca-a__close, .ca-b__close { opacity: 0.6 } .ca-a__close:hover, .ca-b__close:hover { opacity: 1 } .ca-c--x, .ca-e__row { gap: 0 }`
);
put("child.svelte", `<li class="ca-e__row"></li>`);

/** The parts the manifest builder lists for a component file written to `dir`. */
function partsOf(file: string, src: string) {
	put(file, src);
	const path = join(dir, file);
	const imported = importedCss(src, dir);
	return extractStyling(
		componentCss(src, dir),
		src,
		new Set(),
		imported,
		appliedIndex(reachableSources(path))
	).parts.map((p) => p.name);
}

const imp = `<script>import './shared.css';</script>`;

describe("parts from an imported sheet (#1722)", () => {
	it("lists only the sheet classes the component applies, plus its own <style> classes", () => {
		expect(
			partsOf(
				"a.svelte",
				`${imp}<button class="ca-a__close"></button><style>.ca-a { color: red }</style>`
			)
		).toEqual(["ca-a", "ca-a__close"]);
		expect(partsOf("b.svelte", `${imp}<button class="ca-b__close"></button>`)).toEqual([
			"ca-b__close",
		]);
	});

	it("counts a static stem completed by an interpolation as applied", () => {
		expect(partsOf("c.svelte", `${imp}<div class="ca-c--{variant}"></div>`)).toEqual(["ca-c--x"]);
	});

	it("does not count a class that only a comment or the <style> block writes", () => {
		expect(
			partsOf(
				"d.svelte",
				`${imp}<!-- ca-a__close --><style>.ca-d { color: red } /* .ca-b__close */</style>`
			)
		).toEqual(["ca-d"]);
	});

	it("counts a class a file the component imports applies on its behalf", () => {
		expect(partsOf("e.svelte", `${imp}<script>import Row from './child.svelte';</script>`)).toEqual(
			["ca-e__row"]
		);
	});
});

describe("component variables (#1891)", () => {
	it("lists a knob the markup reads, not one a comment mentions", () => {
		const src = `<!-- var(--ca-f-old) --><Skeleton height="var(--ca-f-row, 3rem)" /><style>.ca-f { gap: var(--ca-f-gap, 0) }</style>`;
		expect(extractStyling(componentCss(src, dir), src).variables).toEqual([
			"--ca-f-gap",
			"--ca-f-row",
		]);
	});
});
