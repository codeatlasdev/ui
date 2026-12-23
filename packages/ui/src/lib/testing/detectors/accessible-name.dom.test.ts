import { afterEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

afterEach(() => document.body.replaceChildren());

const run = async (html: string) => {
	document.body.innerHTML = `<main>${html}</main>`;
	return (await detectCraft(window, { only: ["accessible-name"] })).map((f) => f.message);
};
const icon = `<svg aria-hidden="true"><path d="M0 0"/></svg>`;

describe("accessible-name (#2416)", () => {
	it("reports an icon button, an unlabelled input and an image without alt", async () => {
		const found = await run(
			`<button>${icon}</button><input type="text" placeholder="Name" /><img src="a.png" /><a href="/x">${icon}</a>`
		);
		expect(found.map((m) => m.split(" has ")[0])).toEqual([
			"<button>",
			'<input type="text">',
			"<img>",
			"<a>",
		]);
	});

	it("takes a name from aria, title, labels, alt, text and values", async () => {
		expect(
			await run(`<button aria-label="Edit">${icon}</button>
				<span id="t">Delete</span><button aria-labelledby="t">${icon}</button>
				<button title="Close">${icon}</button>
				<a href="/"><img src="logo.png" alt="Home" /></a>
				<label>Name <input /></label><label for="q">Search</label><input id="q" />
				<img src="deco.png" alt="" /><input type="submit" />
				<div role="tab">Overview</div><svg role="img"><title>Chart</title></svg>`)
		).toEqual([]);
	});

	it("skips hidden controls and obeys data-ca-audit-ignore", async () => {
		expect(
			await run(`<div aria-hidden="true"><button>${icon}</button></div>
				<input type="hidden" /><button style="display: none">${icon}</button>
				<button data-ca-audit-ignore="accessible-name: a drag handle">${icon}</button>`)
		).toEqual([]);
	});
});
