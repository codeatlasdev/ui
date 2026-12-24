import { afterEach, describe, expect, it, jest, mock, spyOn } from "bun:test";
import { click, fill, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import * as motion from "../motion/index.js";
import Harness from "./Attachments.test.svelte";
import * as actions from "./index.js";

afterEach(() => {
	jest.useRealTimers();
	mock.restore();
});

const hold = (el: Element, ms: number) => {
	el.dispatchEvent(
		new PointerEvent("pointerdown", { bubbles: true, clientX: 7, pointerType: "touch" })
	);
	jest.advanceTimersByTime(ms);
};

describe("actions as attachments (#1914)", () => {
	it("runs from {@attach}, with the event as an option, and still from use:", async () => {
		// happy-dom says yes to every property, `-webkit-touch-callout` of iOS too.
		spyOn(Object.getPrototypeOf(CSS), "supports").mockReturnValue(false);
		const log: string[] = [];
		const { container } = render(Harness, { log: (what: string) => log.push(what) });
		const at = (id: string) => container.querySelector(`[data-id="${id}"]`) as HTMLElement;
		jest.useFakeTimers();
		hold(at("attach"), 500);
		hold(at("use"), 500);
		jest.useRealTimers();
		expect(log).toEqual(["attach 7", "use 7"]);
		const reveal = spyOn(HTMLElement.prototype, "scrollIntoView").mockReturnValue(undefined);
		for (const id of ["both", "legacy"]) {
			at(id).tabIndex = -1;
			at(id).focus();
			expect(reveal.mock.contexts.at(-1)).toBe(at(id));
		}
		log.length = 0;
		await click(container.querySelector("[data-ca-swipe-fallback]") as HTMLElement);
		expect(log).toEqual(["outside", "swipe button"]);
		const input = container.querySelector("input") as HTMLInputElement;
		await fill(input, "123.456");
		expect(input.value).toBe("123456");
	});

	it("follows its options", async () => {
		const log: string[] = [];
		const { container, rerender } = render(Harness, {
			log: (what: string) => log.push(what),
			duration: 500,
		});
		await rerender({ duration: 100 });
		jest.useFakeTimers();
		hold(container.querySelector('[data-id="attach"]') as Element, 100);
		expect(log).toEqual(["attach 7"]);
	});

	it("liveFlash flashes on a change of its getter, never on the first value", async () => {
		// happy-dom resolves no `var()`: give the duration token a value, so motion is on.
		const real = globalThis.getComputedStyle;
		spyOn(globalThis, "getComputedStyle").mockImplementation(
			(el) =>
				new Proxy(real(el), {
					get: (t, k) => (k === "transitionDuration" ? "0.1s" : Reflect.get(t, k, t)),
				})
		);
		const animate = spyOn(HTMLElement.prototype, "animate").mockReturnValue({
			cancel() {},
		} as Animation);
		const { container, rerender } = render(Harness, { log: () => {}, total: 1 });
		const out = container.querySelector("output") as HTMLElement;
		expect(out.hasAttribute("data-ca-flash")).toBe(false);
		await rerender({ total: 2 });
		expect(animate).toHaveBeenCalledTimes(1);
		expect(out.hasAttribute("data-ca-flash")).toBe(true);
	});

	it("detaching removes every listener it added", () => {
		const attachments = {
			autofocus: actions.autofocus(),
			clickOutside: actions.clickOutside(() => {}),
			clipboard: actions.clipboard("x"),
			dropfiles: actions.dropfiles({ onfiles() {} }),
			edgeSwipeBack: actions.edgeSwipeBack(),
			focusTrap: actions.focusTrap(true),
			keyboardAware: actions.keyboardAware(),
			longpress: actions.longpress(),
			pressable: actions.pressable(),
			reveal: motion.reveal(),
			scannerInput: actions.scannerInput({ onScan() {} }),
			scrollFocusable: actions.scrollFocusable(),
			spatialNav: actions.spatialNav(),
			stagger: motion.stagger(),
			swipeAction: actions.swipeAction({}),
			warmOnIdle: actions.createWarmOnIdle(async () => {})(["/a"]),
		};
		const left: string[] = [];
		for (const [name, attach] of Object.entries(attachments)) {
			const open = new Set<string>();
			const key = (type: string, options: unknown) =>
				`${name} ${type} ${typeof options === "object" && options ? !!(options as AddEventListenerOptions).capture : !!options}`;
			const el = document.createElement("div");
			document.body.append(el);
			for (const target of [el, document, window] as EventTarget[]) {
				const { addEventListener, removeEventListener } = target;
				spyOn(target, "addEventListener").mockImplementation(
					(...a: Parameters<typeof addEventListener>) => {
						open.add(key(a[0], a[2]));
						return addEventListener.apply(target, a);
					}
				);
				spyOn(target, "removeEventListener").mockImplementation(
					(...a: Parameters<typeof addEventListener>) => {
						open.delete(key(a[0], a[2]));
						return removeEventListener.apply(target, a);
					}
				);
			}
			const detach = attach(el as never);
			if (detach) detach();
			left.push(...open);
			mock.restore();
			el.remove();
		}
		expect(left).toEqual([]);
	});
});
