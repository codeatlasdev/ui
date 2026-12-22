import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test";
import { createStruggleDetector, type StruggleOptions, type StruggleSignal } from "./struggle.js";

let stop = () => {};
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
	stop();
	jest.useRealTimers();
	document.body.replaceChildren();
});

function page(html: string, options: Partial<StruggleOptions>) {
	document.body.innerHTML = html;
	const signals: StruggleSignal[] = [];
	stop = createStruggleDetector({ ...options, onSignal: (s) => signals.push(s) }).attach();
	const press = (el: Element, detail = 1) => {
		const init = { bubbles: true, cancelable: true, button: 0, detail, clientX: 5, clientY: 5 };
		el.dispatchEvent(new PointerEvent("pointerdown", { ...init, isPrimary: true }));
		el.dispatchEvent(new MouseEvent("click", init));
	};
	const el = (q: string) => document.querySelector(q) as HTMLElement;
	return { signals, press, el, kinds: () => signals.map((s) => s.kind) };
}
/** Lets the observer and the window of a dead click run out. */
async function later() {
	await Promise.resolve();
	jest.advanceTimersByTime(5000);
}

describe("dead click (#2357)", () => {
	it("is off unless enabled", async () => {
		const { press, el, signals } = page("<button>x</button>", {});
		press(el("button"));
		await later();
		expect(signals).toEqual([]);
	});

	it("a click that produces nothing signals once per control", async () => {
		const { press, el, signals } = page("<button><span>x</span></button>", { deadClicks: true });
		press(el("span"));
		await later();
		press(el("button"));
		await later();
		expect(signals).toMatchObject([{ kind: "dead-click", target: el("button"), count: 1 }]);
	});

	const responses: [string, () => unknown][] = [
		["a DOM change", () => document.body.append(document.createElement("p"))],
		["a request", () => fetch("data:text/plain,x")],
		[
			"an XHR",
			() => {
				const x = new XMLHttpRequest();
				x.open("GET", "data:,");
				x.send();
			},
		],
		["a navigation", () => history.pushState(null, "", "#next")],
		["a layer (popover toggle)", () => document.body.dispatchEvent(new Event("toggle"))],
		["focus moving elsewhere", () => (document.querySelector("input") as HTMLElement).focus()],
	];
	for (const [name, respond] of responses)
		it(`${name} after the click is not a dead click`, async () => {
			const { press, el, signals } = page("<button>x</button><input>", { deadClicks: true });
			el("button").addEventListener("click", () => void respond());
			press(el("button"));
			await later();
			expect(signals).toEqual([]);
		});

	it("plain text, a real link and a selected tab are not controls that should answer", async () => {
		const { press, el, signals } = page(
			'<p>text</p><a href="/next">go</a><div role="tab" aria-selected="true">t</div>',
			{ deadClicks: true }
		);
		for (const q of ["p", "a", "[role=tab]"]) {
			press(el(q));
			await later();
		}
		expect(signals).toEqual([]);
	});

	it("puts fetch back once the window is over", async () => {
		const original = fetch;
		const { press, el } = page("<button>x</button>", { deadClicks: true });
		press(el("button"));
		await later();
		expect(fetch).toBe(original);
	});
});

describe("disabled click (#2357)", () => {
	it("is off unless enabled", () => {
		const { press, el, signals } = page('<button aria-disabled="true">x</button>', {});
		press(el("button"));
		press(el("button"));
		expect(signals).toEqual([]);
	});

	it("repeated clicks on an aria-disabled control signal once, and not as rage", () => {
		const { press, el, kinds } = page('<button aria-disabled="true">x</button>', {
			disabledClicks: true,
		});
		press(el("button"));
		expect(kinds()).toEqual([]);
		for (let i = 0; i < 5; i++) press(el("button"));
		expect(kinds()).toEqual(["disabled-click"]);
	});

	it("keyboard activation counts too", () => {
		const { el, kinds } = page('<button aria-disabled="true">x</button>', { disabledClicks: true });
		el("button").click();
		el("button").click();
		expect(kinds()).toEqual(["disabled-click"]);
	});

	it("a disabled button that lets the pointer through is found by where it is", () => {
		const { press, el, signals } = page("<div><button disabled>x</button></div>", {
			disabledClicks: { count: 2 },
		});
		el("button").getBoundingClientRect = () => new DOMRect(0, 0, 40, 20);
		press(el("div"));
		press(el("div"));
		press(el("div"));
		expect(signals).toMatchObject([{ kind: "disabled-click", target: el("button"), count: 2 }]);
	});
});
