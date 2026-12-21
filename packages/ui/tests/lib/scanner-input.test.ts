import { afterAll, afterEach, beforeEach, describe, expect, it, jest, spyOn } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import type { ScannerInputOptions } from "../../src/lib/actions/scanner-input.js";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());
const { scannerInput } = await import("../../src/lib/actions/scanner-input.js");

// #1153: a barcode reader types like a keyboard. A burst ended by Enter or Tab is a scan; a person's
// typing is not, and a focused field keeps its own keys.
let now = 0;
let clock: ReturnType<typeof spyOn>;
beforeEach(() => {
	now = 1000;
	clock = spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => {
	clock.mockRestore();
	document.body.innerHTML = "";
});

function setup(opts: Partial<ScannerInputOptions> = {}) {
	const onScan = jest.fn();
	const node = document.createElement("div");
	document.body.append(node);
	const act = scannerInput(node, { onScan, ...opts });
	return { onScan, node, act };
}
/** Press `keys` on `target`, `gap` ms apart. Returns the keydown events. */
function type(keys: string[], gap: number, target: EventTarget = document.body) {
	return keys.map((key) => {
		now += gap;
		const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
		target.dispatchEvent(e);
		return e;
	});
}
const CODE = [..."7891234567895"];

describe("scannerInput (#1153)", () => {
	it("a fast burst ended by Enter calls onScan once with the code", () => {
		const { onScan, act } = setup();
		const [, , , , , , , , , , , , , enter] = type([...CODE, "Enter"], 10);
		expect(onScan).toHaveBeenCalledTimes(1);
		expect(onScan).toHaveBeenCalledWith("7891234567895");
		expect(enter.defaultPrevented).toBe(true);
		act?.destroy?.();
	});

	it("Tab ends a scan too, and a custom terminator replaces the defaults", () => {
		const a = setup();
		type([..."ABC123", "Tab"], 10);
		expect(a.onScan).toHaveBeenCalledWith("ABC123");
		a.act?.destroy?.();
		const b = setup({ terminators: ["F9"] });
		type([..."ABC123", "Enter"], 10);
		expect(b.onScan).not.toHaveBeenCalled();
		type([..."ABC123", "F9"], 10);
		expect(b.onScan).toHaveBeenCalledWith("ABC123");
		b.act?.destroy?.();
	});

	it("Shift before a capital does not break the burst, another key does", () => {
		const { onScan, act } = setup();
		type(["A", "Shift", "B", "C", "Enter"], 10);
		expect(onScan).toHaveBeenCalledWith("ABC");
		type([..."ABC", "ArrowLeft", "D", "Enter"], 10);
		expect(onScan).toHaveBeenCalledTimes(1);
		act?.destroy?.();
	});

	it("slow human typing never fires", () => {
		const { onScan, act } = setup();
		const [, , , , , , enter] = type([..."123456", "Enter"], 180);
		expect(onScan).not.toHaveBeenCalled();
		expect(enter.defaultPrevented).toBe(false);
		act?.destroy?.();
	});

	it("a pause inside the burst starts over: only the fast tail counts", () => {
		const { onScan, act } = setup({ minLength: 4 });
		type([..."12"], 10);
		type([..."3456"], 400);
		type(["Enter"], 10);
		expect(onScan).not.toHaveBeenCalled();
		type(["7"], 400);
		type([..."890", "Enter"], 10);
		expect(onScan).toHaveBeenCalledWith("7890");
		act?.destroy?.();
	});

	it("a burst shorter than minLength is not a scan, and a second scan starts clean", () => {
		const { onScan, act } = setup();
		type([..."12", "Enter"], 10);
		expect(onScan).not.toHaveBeenCalled();
		type([..."ABCD", "Enter"], 10);
		type([..."EFGH", "Enter"], 10);
		expect(onScan.mock.calls).toEqual([["ABCD"], ["EFGH"]]);
		act?.destroy?.();
	});

	it("a held key (auto-repeat) is not a scan", () => {
		const { onScan, act } = setup();
		for (let i = 0; i < 6; i++) {
			now += 10;
			document.body.dispatchEvent(
				new KeyboardEvent("keydown", { key: "a", repeat: i > 0, bubbles: true })
			);
		}
		type(["Enter"], 10);
		expect(onScan).not.toHaveBeenCalled();
		act?.destroy?.();
	});

	it("does not intercept while a text field has focus", () => {
		const { onScan, act } = setup();
		const input = document.createElement("input");
		const area = document.createElement("textarea");
		const editable = document.createElement("div");
		editable.contentEditable = "true";
		const select = document.createElement("select");
		document.body.append(input, area, editable, select);
		for (const field of [input, area, editable, select]) {
			const events = type([...CODE, "Enter"], 10, field);
			expect(events.at(-1)?.defaultPrevented).toBe(false);
		}
		expect(onScan).not.toHaveBeenCalled();
		act?.destroy?.();
	});

	it("a checkbox or a button is not a text field: the scan goes through", () => {
		const { onScan, act } = setup();
		const box = document.createElement("input");
		box.type = "checkbox";
		document.body.append(box);
		type([...CODE, "Enter"], 10, box);
		expect(onScan).toHaveBeenCalledTimes(1);
		act?.destroy?.();
	});

	it("ignores shortcuts with a modifier", () => {
		const { onScan, act } = setup();
		for (const key of [..."ABCD"]) {
			now += 10;
			document.body.dispatchEvent(
				new KeyboardEvent("keydown", { key, ctrlKey: true, bubbles: true })
			);
		}
		type(["Enter"], 10);
		expect(onScan).not.toHaveBeenCalled();
		act?.destroy?.();
	});

	it("update swaps the handler and destroy stops listening", () => {
		const first = jest.fn();
		const { onScan, act } = setup();
		act?.update?.({ onScan: first });
		type([..."ABCD", "Enter"], 10);
		expect(onScan).not.toHaveBeenCalled();
		expect(first).toHaveBeenCalledTimes(1);
		act?.destroy?.();
		type([..."ABCD", "Enter"], 10);
		expect(first).toHaveBeenCalledTimes(1);
	});
});
