import { describe, expect, it } from "bun:test";
import { join } from "node:path";

const lib = join(import.meta.dir, "../../src/lib");
const read = async (file: string) =>
	(await Bun.file(join(lib, file)).text()).replace(/\/\*[\s\S]*?\*\//g, "");

/** Every `:hover` rule of a stylesheet with the blocks it sits in. */
function hovers(css: string) {
	const open: string[] = [];
	const found: { selector: string; inside: string }[] = [];
	for (const [, text, brace] of css.matchAll(/([^{};]*)([{};])/g)) {
		if (brace === "}") open.pop();
		if (brace !== "{") continue;
		const selector = text.trim();
		if (selector.includes(":hover")) found.push({ selector, inside: open.join(" ") });
		open.push(selector);
	}
	return found;
}

// #2866: a phone keeps `:hover` on what was tapped last, and a long press selected the label of a control.
describe("touch states", () => {
	for (const file of ["components/Button/Button.svelte", "components/Button/icon-button.css"])
		it(`${file}: the hover look needs a pointer that hovers`, async () => {
			const rules = hovers((await read(file)).replace(/^[\s\S]*<style>/, ""));
			expect(rules.length).toBeGreaterThan(0);
			expect(rules.filter((r) => !r.inside.includes("(hover: hover)"))).toEqual([]);
		});

	// Measured in Chromium: 180 elements restyled for 20 rows with `:root:has(nav…)`, 20 without it.
	it("no rule restyles the page for every element that is added", async () => {
		const found: string[] = [];
		for (const file of new Bun.Glob("**/*.{css,svelte}").scanSync(lib)) {
			if (file.includes(".test.")) continue;
			const rules = (await read(file)).match(/(?::root|\bhtml|\bbody)[^\s,{]*:has\([a-z][^{]*/g);
			for (const rule of rules ?? []) found.push(`${file}: ${rule.trim()}`);
		}
		expect(found).toEqual([]);
	});

	it("the rows of a list are as tall as a finger needs (#2868)", async () => {
		for (const [file, row] of [
			["Select/select.css", ".ca-sel__item"],
			["Combobox/combobox.css", ".ca-combobox__item"],
		] as const)
			expect((await read(`components/${file}`)).replace(/\s+/g, " ")).toContain(
				`@media (pointer: coarse) { ${row} { min-height: var(--ca-touch-target);`
			);
	});

	// iOS draws its keyboard translucent, and tells its new height when the animation ends (#2868).
	it("a pane that ends on the keyboard is painted under it", async () => {
		for (const file of [
			"MasterDetail/master-detail.css",
			"MobilePane/MobilePane.svelte",
			"Dialog/dialog.css",
		])
			expect(await read(`components/${file}`)).toMatch(/0 var\(--ca-viewport-gap, 0px\) 0 0 var/);
		for (const file of ["Sheet/sheet.css", "Drawer/Drawer.svelte"])
			expect(await read(`components/${file}`)).toMatch(/box-shadow: [^;]*--ca-x-under/);
	});

	it("the room for the home indicator is made once in a pane (#2868)", async () => {
		const md = await read("components/MasterDetail/master-detail.css");
		expect(md).toMatch(/\[data-state='modal'\]\[open\] > \* \{ --ca-safe-bottom: 0px/);
		const pane = await read("components/MobilePane/MobilePane.svelte");
		expect(pane).toMatch(/__body > :global\(\*\) \{ --ca-safe-bottom: 0px/);
	});

	it("a long press does not select the label of a control", async () => {
		const [held = ""] =
			(await read("styles/base.css")).match(
				/\(pointer: coarse\) \{\s*:is[^{}]*\{\s*-webkit-user-select: none/
			) ?? [];
		for (const control of ["button", '[role="tab"]', "nav a"]) expect(held).toContain(control);
	});
});
