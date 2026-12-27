import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import { render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./LayerText.test.svelte";

// #3084: a layer is a child of whoever opens it in the DOM. Its text must not be.
stubPopoverApi();
const LIB = join(import.meta.dir, "..");
/** A component that draws a layer root of its own: a `<dialog>`, a popover, or a call into the layer engine. */
const ROOT = /^\s*<dialog(\s|$)|popover="(auto|manual)"|openLayer\(|overModal/m;
const roots = [...new Bun.Glob("**/*.svelte").scanSync(LIB)]
	.filter((f) => !f.endsWith(".test.svelte") && ROOT.test(readFileSync(join(LIB, f), "utf8")))
	.sort();

/** Every sheet a component brings with it, the way a bundler follows its imports. */
function sheets(file: string, seen = new Set<string>()): Set<string> {
	if (seen.has(file) || !existsSync(file)) return seen;
	seen.add(file);
	for (const m of readFileSync(file, "utf8").matchAll(
		/(?:import\s+(?:[\w{}\s,]+from\s+)?|@import\s+)["'](\.[^"']+\.(?:css|svelte))["']/g
	))
		sheets(join(dirname(file), m[1]), seen);
	return seen;
}

/** happy-dom drops what is inside `@layer`: the layers are removed, the reset first so any other rule wins. */
function apply(files: Set<string>) {
	const css = [...files]
		.filter((f) => f.endsWith(".css") || f.endsWith(".svelte"))
		.sort((a, b) => Number(b.endsWith("layer-text.css")) - Number(a.endsWith("layer-text.css")))
		.map((f) => {
			const source = readFileSync(f, "utf8");
			const sheet = f.endsWith(".svelte") ? (source.split(/<style>|<\/style>/)[1] ?? "") : source;
			return sheet
				.replace(/^\s*@(layer [^;{]+|import [^;]+);/gm, "")
				.replace(/^\s*@layer [\w.]+ \{([\s\S]*)\}\s*$/m, "$1");
		});
	// The rail measures its dock: happy-dom has no padding to parse without one.
	css.push("ul { padding: 0 }");
	for (const text of css)
		document.head.appendChild(document.createElement("style")).textContent = text;
}

const HOSTILE =
	"white-space:nowrap;text-transform:uppercase;font-size:9px;text-align:center;letter-spacing:3px;word-spacing:9px;" +
	"text-indent:9px;word-break:break-all;overflow-wrap:anywhere;font-style:italic;line-height:3;cursor:wait;" +
	"user-select:none;pointer-events:none;visibility:hidden;color:red;font-weight:900";
const PROPS =
	"whiteSpace textTransform fontSize textAlign letterSpacing wordSpacing textIndent wordBreak overflowWrap fontStyle lineHeight cursor userSelect pointerEvents visibility color fontWeight".split(
		" "
	) as (keyof CSSStyleDeclaration)[];
const LAYER = ".ca-floating, dialog, [popover], .ca-toaster";

async function textStyles(which: string, body: string) {
	// Set here: happy-dom cannot read the preset sheets, and reads the token calc() as NaN on its first pass.
	document.body.style.cssText = `--ca-text-primary:black;--ca-font-size-body1:15px;${body}`;
	const screen = render(Harness, { which });
	await until(() => document.querySelector(LAYER) || null);
	const styles = [...document.querySelectorAll<HTMLElement>(LAYER)].map((el) => {
		const s = getComputedStyle(el);
		return Object.fromEntries(PROPS.map((p) => [p, s[p]]));
	});
	screen.unmount();
	return styles;
}

// happy-dom lays nothing out: enough room for one module, so the rail and the top bar draw their "More" menus.
const sizes = { offsetHeight: 40, clientHeight: 50, clientWidth: 100 };
for (const [name, value] of Object.entries(sizes)) {
	const was = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name);
	beforeAll(() => {
		Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value });
	});
	afterAll(() => {
		if (was) Object.defineProperty(HTMLElement.prototype, name, was);
		else Reflect.deleteProperty(HTMLElement.prototype, name);
	});
}

afterEach(() => {
	document.head.replaceChildren();
	document.body.replaceChildren();
	document.body.style.cssText = "";
});

describe("the text of a layer (#3084)", () => {
	it.each(roots)("%s reads the same under any parent", async (file) => {
		apply(new Set([join(LIB, "styles/tokens.css"), ...sheets(join(LIB, file))]));
		const neutral = await textStyles(file, "");
		expect(await textStyles(file, HOSTILE)).toEqual(neutral);
	});
});
