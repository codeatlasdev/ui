import "./text.css";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";

// #724: .ca-truncate (one line, ellipsis, shrinks inside flex/grid) and .ca-clamp (N lines, --ca-clamp).
const host = document.createElement("div");
afterEach(() => host.remove());
const LONG =
	"A very long conversation title that does not fit in a narrow phone column at all ".repeat(3);

describe("text utilities (#724)", () => {
	it(".ca-truncate shrinks inside a flex row and adds an ellipsis, no page scroll at 360px", async () => {
		await page.viewport(360, 780);
		host.innerHTML = `<div style="display:flex;gap:8px"><span>Icon</span><span class="ca-truncate" data-t>${LONG}</span></div>`;
		document.body.append(host);
		const t = host.querySelector("[data-t]") as HTMLElement;
		const cs = getComputedStyle(t);
		expect(cs.textOverflow).toBe("ellipsis");
		expect(cs.whiteSpace).toBe("nowrap");
		expect(t.scrollWidth).toBeGreaterThan(t.clientWidth);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
	});

	it(".ca-clamp cuts at --ca-clamp lines and shows the whole text when it fits", async () => {
		host.innerHTML = `<p class="ca-clamp" style="--ca-clamp: 3; width: 200px; line-height: 20px" data-c>${LONG}</p><p class="ca-clamp" style="width: 200px; line-height: 20px" data-s>Short</p>`;
		document.body.append(host);
		const c = host.querySelector("[data-c]") as HTMLElement;
		expect(c.getBoundingClientRect().height).toBeCloseTo(60, 0);
		expect(c.scrollHeight).toBeGreaterThan(c.clientHeight);
		const s = host.querySelector("[data-s]") as HTMLElement;
		expect(s.scrollHeight).toBe(s.clientHeight);
	});

	it(".ca-clamp defaults to 2 lines", async () => {
		host.innerHTML = `<p class="ca-clamp" style="width: 200px; line-height: 20px" data-c>${LONG}</p>`;
		document.body.append(host);
		expect(
			(host.querySelector("[data-c]") as HTMLElement).getBoundingClientRect().height
		).toBeCloseTo(40, 0);
	});
});

describe(".ca-measure (#1080)", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});
	const TEXT =
		"Line length research is about running text and says nothing against a wide board, table or inbox. An app that puts one cap on every screen gets it wrong twice: help lines far too long on a big monitor, and dead areas beside lists and dashboards, while a short cap cuts a wide tab strip. ".repeat(
			2
		);
	// Longest rendered line, in characters (a ch is the width of "0", not of an average letter).
	function longestLine(p: HTMLElement) {
		const node = p.firstChild as Text;
		const r = document.createRange();
		let top = Number.NaN;
		let count = 0;
		let max = 0;
		for (let i = 0; i < node.length; i++) {
			r.setStart(node, i);
			r.setEnd(node, i + 1);
			const t = Math.round(r.getBoundingClientRect().top);
			if (t !== top) {
				top = t;
				count = 0;
			}
			max = Math.max(max, ++count);
		}
		return max;
	}

	it("caps running text at most 75 characters a line at 2560px; without it, unchanged", async () => {
		await page.viewport(2560, 900);
		host.innerHTML = `<p class="ca-measure" data-m>${TEXT}</p><p data-u>${TEXT}</p>`;
		document.body.append(host);
		const m = host.querySelector("[data-m]") as HTMLElement;
		const u = host.querySelector("[data-u]") as HTMLElement;
		const ch = (() => {
			const z = document.createElement("span");
			z.textContent = "0".repeat(100);
			m.append(z);
			const w = z.getBoundingClientRect().width / 100;
			z.remove();
			return w;
		})();
		expect(m.getBoundingClientRect().width).toBeLessThanOrEqual(75 * ch + 1);
		expect(longestLine(m)).toBeLessThanOrEqual(75);
		expect(longestLine(m)).toBeGreaterThan(50);
		expect(u.getBoundingClientRect().width).toBeGreaterThan(2000);
	});

	it("follows --ca-measure", async () => {
		host.innerHTML = `<p class="ca-measure" style="--ca-measure: 20ch" data-m>${TEXT}</p>`;
		document.body.append(host);
		expect(longestLine(host.querySelector("[data-m]") as HTMLElement)).toBeLessThan(35);
	});
});
