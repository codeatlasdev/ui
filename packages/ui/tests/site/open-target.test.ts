import { describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import { openTarget } from "../../../../site/src/components/docs/open-target.ts";

// An anchor into a folded block has to open it, also in a browser that does not do that by itself.
describe("openTarget", () => {
	const { document } = new Window();
	document.body.innerHTML = `<details><summary>a</summary><details><summary>b</summary><p id="ref-E01">x</p></details></details><details id="other"></details>`;
	const open = () => [...document.querySelectorAll("details")].map((d) => d.open);

	it("opens every block around the target, and no other", () => {
		openTarget(document as unknown as Document, "#ref-E01");
		expect(open()).toEqual([true, true, false]);
	});

	it("leaves the page alone for no hash, an unknown id or a broken escape", () => {
		for (const d of document.querySelectorAll("details")) d.open = false;
		for (const hash of ["", "#nope", "#%E0%A4%A"])
			openTarget(document as unknown as Document, hash);
		expect(open()).toEqual([false, false, false]);
	});
});
