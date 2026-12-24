import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";

// happy-dom lays nothing out and reads no `@layer` or `@container`: the card rules are applied unwrapped, to check
// that they reach the parts of a UserCell. The layout itself is checked in a browser.
const css = readFileSync(new URL("./table-cards.css", import.meta.url), "utf8")
	.replace(/\/\*[\s\S]*?\*\//g, "")
	.match(/table\.ca-table[^{}]*\{[^{}]*\}/g)!
	.filter((rule) => !rule.includes(":has("))
	.join("\n");

describe("SimpleTable cards: a long name beside the actions (#2803)", () => {
	it("lets the name and the email wrap in a column that can shrink", () => {
		const sheet = document.createElement("style");
		sheet.textContent = css;
		document.head.append(sheet);
		document.body.innerHTML = `<table class="ca-table ca-table--cards"><tbody><tr><td><div class="ca-user-cell">
			<span class="ca-user-cell__name">A long name</span><span class="ca-user-cell__email">a@example.com</span>
			</div></td><td data-cell="actions"><button>Remove</button></td></tr></tbody></table>`;
		const style = (q: string) => getComputedStyle(document.querySelector(q)!);
		const wrap = [
			style(".ca-user-cell__name").whiteSpace,
			style(".ca-user-cell__email").whiteSpace,
		];
		const column = style("td").gridTemplateColumns;
		sheet.remove();
		expect([...wrap, column]).toEqual(["normal", "normal", "minmax(0, 1fr)"]);
	});
});
