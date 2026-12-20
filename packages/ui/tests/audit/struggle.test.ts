import { describe, expect, it } from "bun:test";
import {
	createSessionGate,
	createStruggleDetector,
	type StruggleOptions,
	type StruggleSignal,
} from "../../src/lib/feedback/struggle.js";

const button = { id: "b" };
const other = { id: "o" };
const formA = { id: "a" };
const formB = { id: "b" };

function make(extra: Partial<StruggleOptions> = {}) {
	const signals: StruggleSignal[] = [];
	const d = createStruggleDetector({ onSignal: (s) => signals.push(s), ...extra });
	return { d, signals };
}
const click = (
	d: ReturnType<typeof make>["d"],
	at: number,
	target: unknown = button,
	x = 10,
	y = 10
) => d.click({ x, y, target, at });

describe("rage click", () => {
	it("three clicks within 800 ms on the same target fire rage-click", () => {
		const { d, signals } = make();
		click(d, 0);
		click(d, 300);
		click(d, 700);
		expect(signals).toHaveLength(1);
		expect(signals[0]).toMatchObject({ kind: "rage-click", target: button, count: 3 });
	});
	it("two clicks do not fire, even close together", () => {
		const { d, signals } = make();
		click(d, 0);
		click(d, 100);
		expect(signals).toHaveLength(0);
	});
	it("three clicks spread over 2 s do not fire", () => {
		const { d, signals } = make();
		click(d, 0);
		click(d, 1000);
		click(d, 2000);
		expect(signals).toHaveLength(0);
	});
	it("clicks on different targets do not add up", () => {
		const { d, signals } = make();
		click(d, 0, button);
		click(d, 100, other);
		click(d, 200, button);
		expect(signals).toHaveLength(0);
	});
	it("clicks farther apart than the radius do not add up", () => {
		const { d, signals } = make();
		click(d, 0, button, 0, 0);
		click(d, 100, button, 300, 0);
		click(d, 200, button, 600, 0);
		expect(signals).toHaveLength(0);
	});
	it("count, windowMs and radius are options", () => {
		const { d, signals } = make({ rageClicks: { count: 2, windowMs: 100, radius: 5 } });
		click(d, 0);
		click(d, 90);
		expect(signals).toHaveLength(1);
		click(d, 500);
		click(d, 700);
		expect(signals).toHaveLength(1);
	});
	it("after firing, the next burst needs three fresh clicks", () => {
		const { d, signals } = make();
		click(d, 0);
		click(d, 100);
		click(d, 200);
		click(d, 300);
		click(d, 400);
		expect(signals).toHaveLength(1);
		click(d, 500);
		expect(signals).toHaveLength(2);
	});
	it("rageClicks: false turns it off", () => {
		const { d, signals } = make({ rageClicks: false });
		click(d, 0);
		click(d, 1);
		click(d, 2);
		expect(signals).toHaveLength(0);
	});
});

describe("invalid submit", () => {
	it("two invalid submits in a row on the same form fire invalid-submit", () => {
		const { d, signals } = make();
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(0);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(1);
		expect(signals[0]).toMatchObject({ kind: "invalid-submit", target: formA, count: 2 });
	});
	it("a valid submit in between starts over", () => {
		const { d, signals } = make();
		d.invalidSubmit(formA);
		d.validSubmit(formA);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(0);
	});
	it("another form does not add up", () => {
		const { d, signals } = make();
		d.invalidSubmit(formA);
		d.invalidSubmit(formB);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(0);
	});
	it("invalidSubmits is the number of attempts", () => {
		const { d, signals } = make({ invalidSubmits: 3 });
		d.invalidSubmit(formA);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(0);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(1);
	});
	it("invalidSubmits: false turns it off", () => {
		const { d, signals } = make({ invalidSubmits: false });
		d.invalidSubmit(formA);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(0);
	});
});

describe("gate", () => {
	it("lets at most one signal through per session, whatever its kind", () => {
		const { d, signals } = make({ gate: createSessionGate({ storage: memory() }) });
		click(d, 0);
		click(d, 1);
		click(d, 2);
		click(d, 1000);
		click(d, 1001);
		click(d, 1002);
		d.invalidSubmit(formA);
		d.invalidSubmit(formA);
		expect(signals).toHaveLength(1);
	});
	it("another detector in the same session stays quiet", () => {
		const storage = memory();
		const one = make({ gate: createSessionGate({ storage }) });
		const two = make({ gate: createSessionGate({ storage }) });
		click(one.d, 0);
		click(one.d, 1);
		click(one.d, 2);
		click(two.d, 0);
		click(two.d, 1);
		click(two.d, 2);
		expect(one.signals).toHaveLength(1);
		expect(two.signals).toHaveLength(0);
	});
	it("a storage that throws still gates, in memory", () => {
		const gate = createSessionGate({
			storage: {
				getItem: () => {
					throw new Error("denied");
				},
				setItem: () => {
					throw new Error("denied");
				},
			},
		});
		expect(gate.take()).toBe(true);
		expect(gate.take()).toBe(false);
	});
	it("without a gate every signal goes through", () => {
		const { d, signals } = make();
		for (const t of [0, 1000]) {
			click(d, t);
			click(d, t + 1);
			click(d, t + 2);
		}
		expect(signals).toHaveLength(2);
	});
});

function memory(): Pick<Storage, "getItem" | "setItem"> {
	const m = new Map<string, string>();
	return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}
