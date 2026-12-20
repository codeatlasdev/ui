import { describe, expect, it } from "bun:test";
import {
	choiceKeyAction,
	filterOptions,
	isEmptyAnswer,
	isValidTime,
	maskTime,
	parseDecimalBR,
	searchEnterAction,
} from "../../src/lib/forms/step-logic.js";

const base = { highlighted: 0, enabled: [true, true, true, true], filter: "", filterable: false };
const press = (key: string, over: Partial<Parameters<typeof choiceKeyAction>[0]> = {}) =>
	choiceKeyAction({ key, ...base, ...over });

describe("choiceKeyAction (#1119)", () => {
	it("arrows move and wrap at both ends", () => {
		expect(press("ArrowDown")).toEqual({ kind: "highlight", index: 1 });
		expect(press("ArrowDown", { highlighted: 3 })).toEqual({ kind: "highlight", index: 0 });
		expect(press("ArrowUp")).toEqual({ kind: "highlight", index: 3 });
		expect(press("Home", { highlighted: 2 })).toEqual({ kind: "highlight", index: 0 });
		expect(press("End")).toEqual({ kind: "highlight", index: 3 });
	});

	it("skips options that are not available", () => {
		const enabled = [true, false, false, true];
		expect(press("ArrowDown", { enabled })).toEqual({ kind: "highlight", index: 3 });
		expect(press("ArrowUp", { enabled })).toEqual({ kind: "highlight", index: 3 });
		expect(press("End", { enabled: [true, true, true, false] })).toEqual({
			kind: "highlight",
			index: 2,
		});
		expect(press("Enter", { enabled, highlighted: 1 })).toEqual({ kind: "none" });
	});

	it("Enter picks the highlighted option and does nothing with none", () => {
		expect(press("Enter", { highlighted: 2 })).toEqual({ kind: "pick", index: 2 });
		expect(press("Enter", { highlighted: -1 })).toEqual({ kind: "none" });
	});

	it("1-9 pick that position while the filter is empty", () => {
		expect(press("3")).toEqual({ kind: "pick", index: 2 });
		expect(press("3", { filterable: true })).toEqual({ kind: "pick", index: 2 });
		expect(press("9")).toEqual({ kind: "none" });
		expect(press("0")).toEqual({ kind: "none" });
		expect(press("2", { enabled: [true, false, true] })).toEqual({ kind: "none" });
	});

	it("with a filter typed, a digit is text", () => {
		expect(press("3", { filterable: true, filter: "op" })).toEqual({ kind: "filter", text: "op3" });
	});

	it("letters filter only when there is a filter; Backspace trims; Escape clears", () => {
		expect(press("a", { filterable: true })).toEqual({ kind: "filter", text: "a" });
		expect(press("b", { filterable: true, filter: "a" })).toEqual({ kind: "filter", text: "ab" });
		expect(press("a")).toEqual({ kind: "none" });
		expect(press("Backspace", { filterable: true, filter: "ab" })).toEqual({
			kind: "filter",
			text: "a",
		});
		expect(press("Backspace", { filterable: true })).toEqual({ kind: "none" });
		expect(press("Escape", { filterable: true, filter: "ab" })).toEqual({
			kind: "filter",
			text: "",
		});
		expect(press("Escape", { filterable: true })).toEqual({ kind: "none" });
	});

	it("never acts on a shortcut", () => {
		expect(press("3", { ctrl: true })).toEqual({ kind: "none" });
		expect(press("a", { filterable: true, meta: true })).toEqual({ kind: "none" });
	});
});

describe("searchEnterAction (#1119)", () => {
	const suggestions = [
		{ value: "1", label: "Ana Lima", digits: "12345678901" },
		{ value: "2", label: "Ana Lima Souza" },
	];
	const at = (over: Partial<Parameters<typeof searchEnterAction>[0]>) =>
		searchEnterAction({
			query: "ana",
			highlighted: -1,
			suggestions,
			answeredFor: "ana",
			loading: false,
			...over,
		});

	it("uses a suggestion only when it was highlighted", () => {
		expect(at({ highlighted: 1 })).toEqual({ kind: "use", index: 1 });
		expect(at({})).toEqual({ kind: "create", text: "ana" });
	});

	it("uses the exact name, ignoring accent, case and spaces", () => {
		expect(at({ query: "  ANA   lima ", answeredFor: "  ANA   lima " })).toEqual({
			kind: "use",
			index: 0,
		});
		expect(at({ query: "Ânã Lìma", answeredFor: "Ânã Lìma" })).toEqual({ kind: "use", index: 0 });
	});

	it("matches a document by its digits", () => {
		expect(at({ query: "123.456.789-01", answeredFor: "123.456.789-01" })).toEqual({
			kind: "use",
			index: 0,
		});
		expect(at({ query: "123", answeredFor: "123" })).toEqual({ kind: "create", text: "123" });
	});

	it("waits while loading and never uses the answer to an older query", () => {
		expect(at({ loading: true, highlighted: 0 })).toEqual({ kind: "wait" });
		expect(at({ query: "ana l", answeredFor: "ana", highlighted: 0 })).toEqual({ kind: "wait" });
	});

	it("an empty query does nothing", () => {
		expect(at({ query: "  ", answeredFor: "  " })).toEqual({ kind: "none" });
	});
});

describe("filterOptions (#1119)", () => {
	const options = [{ label: "Açúcar" }, { label: "Sal" }, { label: "São Paulo" }];
	it("ignores accents and case and ranks by relevance", () => {
		expect(filterOptions(options, "ACUCAR")).toEqual([{ label: "Açúcar" }]);
		expect(filterOptions(options, "sa").map((o) => o.label)).toEqual(["Sal", "São Paulo"]);
		expect(filterOptions(options, "")).toEqual(options);
		expect(filterOptions(options, "zzz")).toEqual([]);
	});
});

describe("isEmptyAnswer (#1119)", () => {
	it("is empty for null, undefined, blank text and an empty list only", () => {
		for (const v of [null, undefined, "", "   ", []]) expect(isEmptyAnswer(v)).toBe(true);
		for (const v of [5, 0, false, { label: "X" }, "a", [1]]) expect(isEmptyAnswer(v)).toBe(false);
	});
});

describe("parseDecimalBR and time (#1119)", () => {
	it("reads the comma as the decimal mark and the dot as thousands", () => {
		expect(parseDecimalBR("1,5")).toBe(1.5);
		expect(parseDecimalBR("1.234,56")).toBe(1234.56);
		expect(parseDecimalBR("-3")).toBe(-3);
		expect(parseDecimalBR("12")).toBe(12);
		expect(parseDecimalBR("1e5")).toBeNaN();
		expect(parseDecimalBR("abc")).toBeNaN();
		expect(parseDecimalBR("")).toBeNaN();
	});

	it("masks HH:MM and rejects an hour or minute out of range", () => {
		expect(maskTime("1234")).toBe("12:34");
		expect(maskTime("12")).toBe("12");
		expect(maskTime("123")).toBe("12:3");
		expect(isValidTime("23:59")).toBe(true);
		expect(isValidTime("99:99")).toBe(false);
		expect(isValidTime("24:00")).toBe(false);
		expect(isValidTime("12:6")).toBe(false);
	});
});
