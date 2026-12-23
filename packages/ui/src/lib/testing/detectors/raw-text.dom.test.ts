import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import { detect } from "../detectors.ts";

afterAll(layoutFromDataRect());
afterEach(() => document.body.replaceChildren());

/** The severity of each finding on a heading-sized element. */
const run = async (html: string) => {
	document.body.innerHTML = `<main data-r="0 0 390 600">${html.replace(/^<(\w+)/, '<$1 data-r="0 0 300 40"')}</main>`;
	return detect(window, { only: ["raw-text"] });
};

describe("raw-text and a name the user gave (#2690)", () => {
	it.each([
		'<h1 translate="no">docs-site</h1>',
		"<h1><code>docs_site</code></h1>",
		"<button><bdi>docs_site</bdi></button>",
		'<h1 contenteditable="true">docs-site</h1>',
	])("does not judge text marked as data: %s", async (html) => {
		expect(await run(html)).toEqual([]);
	});

	it("warns about an unmarked kebab-case name, with both ways out", async () => {
		const [found] = await run("<h1>docs-site</h1>");
		expect(found.severity).toBe("warn");
		expect(found.message).toContain("Write a label");
		expect(found.message).toContain('translate="no"');
	});

	it.each(["user_profile", "d1f21275", "d1f21275-3c4b-4a5d-8e6f-0123456789ab"])(
		"%s on a button is still an error",
		async (id) => {
			expect((await run(`<button>${id}</button>`)).map((f) => f.severity)).toEqual(["error"]);
		}
	);

	it("a page that turns translation off is still judged", async () => {
		document.documentElement.setAttribute("translate", "no");
		try {
			expect(await run("<h1>user_profile</h1>")).toHaveLength(1);
		} finally {
			document.documentElement.removeAttribute("translate");
		}
	});
});
