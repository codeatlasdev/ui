import { describe, expect, test } from "bun:test";
import { moneyAxis } from "../../src/lib/charts/money-axis.js";

const NBSP = "\u00a0";

describe("moneyAxis (#1122)", () => {
	test("150000 cents is R$ 1,5 mil and zero is R$ 0", () => {
		expect(moneyAxis()(150000)).toBe(`R$${NBSP}1,5${NBSP}mil`);
		expect(moneyAxis()(0)).toBe(`R$${NBSP}0`);
		expect(moneyAxis()(50000)).toBe(`R$${NBSP}500`);
	});
	test("takes the currency and locale of the amount", () => {
		expect(moneyAxis({ currency: "USD", locale: "en-US" })(150000)).toBe("$1.5K");
	});
	test("a missing value is the dash, never NaN", () => {
		expect(moneyAxis()(Number.NaN)).toBe("—");
	});
});
