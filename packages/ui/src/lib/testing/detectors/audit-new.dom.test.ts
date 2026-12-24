import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { observeRepeats, stuckLoadingInPage } from "../../../cli/audit/loading.ts";
import { flashIn } from "../../../cli/audit/scheme-flash.ts";
import { detectCraft } from "./craft.ts";
import { detectOptIn } from "./opt-in.ts";

const real = Element.prototype.getBoundingClientRect;
const happy = (window as unknown as { happyDOM: { setViewport(v: { width: number }): void } })
	.happyDOM;
const width = window.innerWidth;
const boxes = (of: (el: Element) => DOMRect) => {
	Element.prototype.getBoundingClientRect = function () {
		return of(this);
	};
};
beforeEach(() => boxes(() => new DOMRect(100, 100, 200, 40)));
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	happy.setViewport({ width });
	document.body.replaceChildren();
});
const page = (html: string, w = 1440) => {
	happy.setViewport({ width: w });
	document.body.innerHTML = html;
};

describe("stuck-loading and request-loop (#2818)", () => {
	it("reports a placeholder that stays, and none that left or is excused", async () => {
		page('<div class="ca-skeleton"></div><div aria-busy="true">x</div>');
		expect((await stuckLoadingInPage(10))[0]?.message).toContain("a skeleton and 1 more");
		page('<div class="ca-skeleton" data-ca-audit-ignore="stuck-loading: endless"></div>');
		expect(await stuckLoadingInPage(10)).toEqual([]);
	});

	it("reports one request asked 6 times in 5 s, not 5 times nor another origin", () => {
		let handler: (r: { method(): string; url(): string }) => void = () => {};
		let at = 0;
		const seen = observeRepeats(
			{ on: (_, h) => (handler = h) },
			{ origin: "http://x.test" },
			() => at
		);
		const ask = (url: string, times: number) => {
			for (let i = 0; i < times; i++) {
				at += 100;
				handler({ method: () => "GET", url: () => url });
			}
		};
		ask("http://x.test/ok", 5);
		ask("http://cdn.test/a", 9);
		expect(seen.findings()).toEqual([]);
		ask("http://x.test/loop", 6);
		expect(seen.findings().map((f) => f.message)).toEqual([
			"GET http://x.test/loop asked 6 times in 5 s",
		]);
	});
});

describe("pane-gutter (#2607)", () => {
	const run = async () =>
		(await detectCraft(window, { only: ["pane-gutter"] })).map((f) => f.message);
	const at = (left: number) =>
		boxes((el) =>
			el.tagName === "MAIN" ? new DOMRect(0, 0, 1000, 800) : new DOMRect(left, 50, 300, 40)
		);

	it("reports a card at the pane edge and passes one with a gutter, a scroll strip and a phone", async () => {
		page('<main><div class="ca-card">x</div></main>');
		at(0);
		expect((await run())[0]).toContain("Card is 0px from the pane edge");
		at(24);
		expect(await run()).toEqual([]);
		at(0);
		page('<main><div style="overflow-x:auto"><div class="ca-card">x</div></div></main>');
		expect(await run()).toEqual([]);
		page('<main><div class="ca-card">x</div></main>', 390);
		expect(await run()).toEqual([]);
	});

	it("measures from the box around a main that has none of its own (display: contents)", async () => {
		page(
			'<div id="pane"><main style="overflow-x: visible"><div class="ca-card">x</div></main></div>'
		);
		const at = (left: number) =>
			boxes((el) =>
				el.tagName === "MAIN"
					? new DOMRect()
					: el.id === "pane"
						? new DOMRect(0, 0, 1000, 800)
						: new DOMRect(left, 50, 300, 40)
			);
		at(46);
		expect(await run()).toEqual([]);
		at(0);
		expect(await run()).toHaveLength(1);
	});
});

describe("calm-colour (#2584)", () => {
	const run = async () =>
		(await detectOptIn(window, { only: ["calm-colour"] })).map(
			(f) => (f as { rule?: string }).rule
		);
	const tint = "background-color:rgb(255,200,200)";
	const block = `<section style="${tint}">a</section>`;

	it("passes neutral cards with one primary button", async () => {
		boxes(() => new DOMRect(100, 100, 400, 200));
		page(
			`<main><section>a</section><section>b</section><button style="${tint}">Save</button></main>`
		);
		expect(await run()).toEqual([]);
	});

	it("reports three tinted blocks, an alert with figures, a triple signal and repeated tiles", async () => {
		boxes(() => new DOMRect(100, 100, 400, 200));
		page(`<main>${block}${block}${block}<div role="alert">3 open, 4 late</div>
<p style="${tint};color:rgb(150,0,0);border-left:4px solid rgb(150,0,0)">x</p></main>`);
		expect((await run()).sort()).toEqual([
			"calm-colour-alert-as-layout",
			"calm-colour-tinted-surfaces",
			"calm-colour-triple-signal",
		]);
		boxes(() => new DOMRect(100, 100, 32, 32));
		page(
			`<main>${`<div><span style="${tint}"><svg></svg></span><b>Item</b></div>`.repeat(3)}</main>`
		);
		expect(await run()).toEqual(["calm-colour-decorative-tile"]);
	});
});

describe("interaction-shift (#2827)", () => {
	const run = async () =>
		(await detectOptIn(window, { only: ["interaction-shift"] })).map((f) => f.message);
	/** `main` moves down by `px` while the disclosure is open. */
	const disclosure = (px: number, label = "Details") => {
		page(
			`<header>h</header><main>m</main><button aria-expanded="false" aria-controls="p">${label}</button>`
		);
		const button = document.querySelector("button")!;
		button.onclick = () =>
			button.setAttribute(
				"aria-expanded",
				String(button.getAttribute("aria-expanded") === "false")
			);
		boxes(
			(el) =>
				new DOMRect(
					0,
					el.tagName === "MAIN" && button.getAttribute("aria-expanded") === "true" ? 60 + px : 60,
					300,
					40
				)
		);
		return button;
	};

	it("fails a disclosure that moves main, passes a stable one", async () => {
		disclosure(30);
		expect(await run()).toEqual(['<main> moved 30px after pressing "Details"']);
		disclosure(0);
		expect(await run()).toEqual([]);
	});

	it("fails a client side navigation that moves the header", async () => {
		page('<header>h</header><nav><a href="/after-shift">Next</a></nav><main>m</main>');
		const before = location.pathname;
		document.querySelector("a")!.onclick = (e) => {
			e.preventDefault();
			history.pushState({}, "", "/after-shift");
		};
		boxes(
			(el) =>
				new DOMRect(0, el.tagName === "HEADER" && location.pathname !== before ? 20 : 0, 300, 40)
		);
		expect(await run()).toEqual(['<header> moved 20px after pressing "Next"']);
		history.replaceState({}, "", before);
	});

	it("never presses a destructive or a submit button", async () => {
		const button = disclosure(30, "Delete account");
		let pressed = 0;
		button.addEventListener("click", () => pressed++);
		await run();
		page('<form><button aria-expanded="false" aria-controls="p">Send</button></form>');
		document.querySelector("form")!.addEventListener("submit", () => pressed++);
		await run();
		expect(pressed).toBe(0);
	});
});

describe("motion (#2593)", () => {
	const own = Object.getOwnPropertyDescriptor(document, "getAnimations");
	const running = (list: () => Animation[]) =>
		Object.defineProperty(document, "getAnimations", { configurable: true, value: list });
	afterEach(() => {
		if (own) Object.defineProperty(document, "getAnimations", own);
		else Reflect.deleteProperty(document, "getAnimations");
	});
	const anim = (target: Element, endTime: number, iterations = 1, keys = ["opacity"]) =>
		({
			effect: {
				target,
				getTiming: () => ({ iterations }),
				getComputedTiming: () => ({ endTime }),
				getKeyframes: () => [Object.fromEntries(keys.map((k) => [k, "0"]))],
			},
			finish: () => {},
		}) as unknown as Animation;
	const run = async () => (await detectOptIn(window, { only: ["motion"] })).map((f) => f.rule);

	it("reports an endless loop, and passes the one of a spinner", async () => {
		page('<i id="a"></i><span class="ca-spinner"><i id="b"></i></span>');
		running(() => [
			anim(document.getElementById("a")!, Infinity, Infinity),
			anim(document.getElementById("b")!, Infinity, Infinity),
		]);
		expect(await run()).toEqual(["motion-endless"]);
	});

	it("reports an exit that is not shorter than the entrance", async () => {
		const menu = (exit: number) => {
			page('<button aria-haspopup="menu">Open</button><div role="menu" hidden>x</div>');
			const layer = document.querySelector<HTMLElement>('[role="menu"]')!;
			const button = document.querySelector("button")!;
			let open = false;
			button.onclick = () => {
				open = true;
				layer.hidden = false;
			};
			document.addEventListener("keydown", () => (open = false), { once: true });
			boxes((el) => ((el as HTMLElement).hidden ? new DOMRect() : new DOMRect(0, 0, 100, 40)));
			running(() => (layer.hidden ? [] : [anim(layer, open ? 100 : exit)]));
		};
		menu(100);
		expect(await run()).toEqual(["motion-exit"]);
		menu(60);
		expect(await run()).toEqual([]);
	});
});

describe("scheme-flash (#2820)", () => {
	const frame = (light: boolean, step = "load") => ({ t: 100, light, step });

	it("reports the first light frame of a page that ends dark, and no light theme", () => {
		expect(flashIn([frame(false), frame(true, "navigation"), frame(false)])[0]?.message).toContain(
			"the navigation"
		);
		expect(flashIn([frame(false), frame(false)])).toEqual([]);
		expect(flashIn([frame(true), frame(true)])).toEqual([]);
	});
});
