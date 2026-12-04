import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";

/**
 * #741: every prose table cell used to be forced to `min-width: 7rem` (105px at the 15px root), so a
 * column holding `string` or `true` took as much room as the description and the table grew 45% taller
 * on a phone. Cells hug their content; only a `data-prose` cell gets a readable measure.
 */
const host = document.createElement("div");
afterEach(() => host.remove());

const table = `<div class="ca-prose"><div class="ca-table-wrap"><table>
<thead><tr><th>Name</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
<tbody><tr>
<td><code>to</code></td><td>string</td><td>sim</td>
<td data-prose>The recipient phone number in international format, including the country code and no spaces.</td>
</tr><tr>
<td><code>unauthorized_client_credentials_error</code></td><td>string</td><td>não</td>
<td>Short.</td>
</tr></tbody></table></div></div>`;

const cells = (row: number) =>
	[...host.querySelectorAll(`tbody tr:nth-child(${row}) td`)] as HTMLElement[];

describe("prose table cells (#741)", () => {
	it("short cells hug their content instead of a 7rem minimum", async () => {
		await page.viewport(360, 800);
		host.innerHTML = table;
		document.body.append(host);
		const [, type, required] = cells(1);
		const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
		expect(type.getBoundingClientRect().width).toBeLessThan(7 * rem);
		expect(required.getBoundingClientRect().width).toBeLessThan(7 * rem);
	});

	it("a data-prose cell keeps a readable measure, tunable by --ca-prose-cell-min", () => {
		host.innerHTML = table;
		document.body.append(host);
		const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
		const a = cells(1)[3];
		expect(Number.parseFloat(getComputedStyle(a).minWidth)).toBe(12 * rem);
		host.style.setProperty("--ca-prose-cell-min", "20rem");
		expect(Number.parseFloat(getComputedStyle(a).minWidth)).toBe(20 * rem);
	});
});

/** Distinct line tops of an element's text: 1 means it never wrapped. */
const lines = (el: Element) => {
	const range = document.createRange();
	range.selectNodeContents(el);
	return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
};

// #1343: `overflow-wrap: anywhere` broke identifiers that fit on the next line ("disconnec" / "t") and split the chip.
describe("prose inline code (#1343)", () => {
	it("a token that fits the column never breaks; a wider one stays inside it", async () => {
		await page.viewport(390, 844);
		host.innerHTML = `<div class="ca-prose" style="width:314px"><p>O WhatsApp recusou o vínculo. Chame <code>connect</code> de novo ou <code>disconnect</code> e leia <code>X-Total-Count</code> na resposta.</p>
<div class="ca-table-wrap"><table><tbody><tr><td><code>to</code></td><td style="width:85px">Envie <code>interactive_not_delivered</code> agora</td></tr></tbody></table></div>
<p>Endpoint <code>https://api.example.com/v1/organizations/acme/conversations/messages/attachments/upload</code> fim.</p></div>`;
		document.body.append(host);
		const [connect, disconnect, total, interactive, url] = host.querySelectorAll<HTMLElement>(
			"code:not(td:first-child code)"
		);
		for (const code of [connect, disconnect, total])
			expect(lines(code), code.textContent ?? "").toBe(1);
		const cell = interactive.parentElement as HTMLElement;
		expect(interactive.getBoundingClientRect().right).toBeLessThanOrEqual(
			cell.getBoundingClientRect().right + 0.5
		);
		const p = url.parentElement as HTMLElement;
		expect(url.getBoundingClientRect().right).toBeLessThanOrEqual(
			p.getBoundingClientRect().right + 0.5
		);
	});
});

// #1344: the scroll cue was black at 14% (invisible on a dark surface) and painted under the opaque header cells.
describe("prose table scroll cue (#1344)", () => {
	it("fades the edge that hides columns, by mask (any theme, header included)", async () => {
		await page.viewport(360, 800);
		host.innerHTML = `<div class="ca-prose dark" data-theme-scope="dark"><div class="ca-table-wrap" tabindex="0" role="region" aria-label="Erros">${table.replace(/^[\s\S]*?<table>/, "<table>").replace(/<\/div><\/div>$/, "")}</div></div>`;
		document.body.append(host);
		const wrap = host.querySelector(".ca-table-wrap") as HTMLElement;
		expect(wrap.scrollWidth).toBeGreaterThan(wrap.clientWidth);
		const edges = () => [
			Number.parseFloat(getComputedStyle(wrap).getPropertyValue("--ca-scroll-fade-start")),
			Number.parseFloat(getComputedStyle(wrap).getPropertyValue("--ca-scroll-fade-end")),
		];
		expect(getComputedStyle(wrap).maskImage).toContain("linear-gradient");
		await expect.poll(() => edges()[1]).toBeGreaterThan(0);
		expect(edges()[0]).toBe(0);
		wrap.scrollLeft = wrap.scrollWidth;
		await expect.poll(() => edges()[1]).toBe(0);
		expect(edges()[0]).toBeGreaterThan(0);
	});
});

// #1345: a definition table (identifier + text) on a phone squeezed its text columns to a word per line.
describe("prose definition table reflow (#1345)", () => {
	it("data-reflow stacks rows under 600px, each cell labelled by its column", async () => {
		await page.viewport(390, 844);
		host.innerHTML = `<div class="ca-prose" style="width:314px"><div class="ca-table-wrap" data-reflow><table>
<thead><tr><th>reason</th><th>Quando</th><th>O que fazer</th></tr></thead>
<tbody><tr><td data-label="reason"><code>link_refused</code></td><td data-label="Quando">O WhatsApp recusou o vínculo do número.</td><td data-label="O que fazer">Chame connect de novo ou disconnect.</td></tr></tbody></table></div></div>`;
		document.body.append(host);
		const wrap = host.querySelector(".ca-table-wrap") as HTMLElement;
		const [, when, todo] = host.querySelectorAll<HTMLElement>("td");
		expect(wrap.scrollWidth).toBeLessThanOrEqual(wrap.clientWidth);
		const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
		for (const cell of [when, todo])
			expect(cell.getBoundingClientRect().width).toBeGreaterThan(16 * rem);
		expect(getComputedStyle(when, "::before").content).toBe('"Quando"');
		expect(getComputedStyle(host.querySelector("thead") as HTMLElement).position).toBe("absolute");
	});

	it("a stacked row's title breaks a long code token inside its card (#1740)", async () => {
		await page.viewport(375, 760);
		host.innerHTML = `<div class="ca-prose" style="width:336px"><div class="ca-table-wrap" data-reflow><table>
<thead><tr><th>Option</th><th>Does</th></tr></thead>
<tbody><tr><td data-label="Option"><code>--agents claude,codex,omp,cursor,gemini,copilot,opencode</code></td><td data-label="Does">Wires exactly those agents.</td></tr></tbody></table></div></div>`;
		document.body.append(host);
		const wrap = host.querySelector(".ca-table-wrap") as HTMLElement;
		expect(wrap.scrollWidth).toBeLessThanOrEqual(wrap.clientWidth);
		const code = host.querySelector("code") as HTMLElement;
		expect(code.getBoundingClientRect().right).toBeLessThanOrEqual(
			wrap.getBoundingClientRect().right
		);
	});

	it("a wide table keeps an identifier on one line (#1740)", async () => {
		await page.viewport(1280, 720);
		host.innerHTML = `<div class="ca-prose" style="width:720px"><div class="ca-table-wrap" data-reflow><table>
<thead><tr><th>Option</th><th>Does</th></tr></thead>
<tbody><tr><td data-label="Option"><code>--agents auto</code></td><td data-label="Does">Wires the agents it finds in the project, the PATH and your home.</td></tr></tbody></table></div></div>`;
		document.body.append(host);
		expect(getComputedStyle(host.querySelector("code") as HTMLElement).whiteSpace).toBe("nowrap");
	});
});
