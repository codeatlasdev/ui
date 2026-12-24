import { afterEach, describe, expect, it } from "bun:test";
import { q } from "../../../../tests/_helpers/dom";
import {
	checkA11y,
	fill,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import EmojiPicker from "./EmojiPicker.svelte";

// #1931: inside EmojiButton's popover the picker mounts while the panel scales in, so the box of a probe read through
// getBoundingClientRect() is the scaled one (32.4px for a 34px cell at 0.95). The rows must take the laid-out size
// that ResizeObserver reports, which a transform does not change.
type Fire = (sizes: Map<Element, number>) => void;
const RealResizeObserver = globalThis.ResizeObserver;
let fire: Fire = () => {};

class FakeResizeObserver {
	private targets: Element[] = [];
	constructor(private callback: ResizeObserverCallback) {
		fire = (sizes) =>
			this.callback(
				this.targets
					.filter((t) => sizes.has(t))
					.map((target) => {
						const blockSize = sizes.get(target) ?? 0;
						return {
							target,
							borderBoxSize: [{ blockSize, inlineSize: 0 }],
							contentBoxSize: [{ blockSize, inlineSize: 0 }],
							devicePixelContentBoxSize: [],
							contentRect: { height: blockSize } as DOMRectReadOnly,
						};
					}),
				this as unknown as ResizeObserver
			);
	}
	observe(target: Element) {
		this.targets.push(target);
	}
	unobserve() {}
	disconnect() {}
}

afterEach(() => {
	globalThis.ResizeObserver = RealResizeObserver;
});

/** A box read through getBoundingClientRect() as a 0.95 scale-in would report it. */
function scaled(el: Element, height: number) {
	el.getBoundingClientRect = () => ({
		height: height * 0.95,
		width: 0,
		x: 0,
		y: 0,
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		toJSON() {},
	});
}

describe("EmojiPicker row geometry", () => {
	it("sizes rows from the laid-out probes, not their transformed box", async () => {
		globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
		const screen = render(EmojiPicker, { onpick: () => {}, recents: 0, locale: "en" });
		const row = await until(() =>
			screen.container.querySelector<HTMLElement>(".ca-emoji__row:not(.ca-emoji__row--head)")
		);
		const cell = q(screen.container, ".ca-emoji__probe--cell");
		const head = q(screen.container, ".ca-emoji__probe--head");
		scaled(cell, 34);
		scaled(head, 26);

		fire(
			new Map([
				[cell, 34],
				[head, 26],
			])
		);
		await until(() => (row.style.getPropertyValue("--_emoji-h") === "34px" ? true : undefined));
		const header = q(screen.container, ".ca-emoji__row--head");
		expect(header.style.getPropertyValue("--_emoji-h")).toBe("26px");
		// the first cell row starts right under the 26px header
		expect(row.style.getPropertyValue("--_emoji-y")).toBe("26px");
	});
});

describe("EmojiPicker a11y", () => {
	// A grid must own rows: while the data loads, and on a search with no match, there is none.
	it("has no empty grid while loading or with no match", async () => {
		const screen = render(EmojiPicker, { onpick: () => {}, recents: 0, locale: "en" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await until(() => screen.container.querySelector(".ca-emoji__row"));
		await fill(q<HTMLInputElement>(screen.container, "input"), "zzzzqqq");
		await until(() => (screen.container.querySelector(".ca-emoji__row") ? undefined : true));
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
