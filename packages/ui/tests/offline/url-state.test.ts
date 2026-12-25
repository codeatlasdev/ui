import { describe, expect, it } from "bun:test";
import { readUrlState, urlParam, writeUrlState } from "../../src/lib/utils/url-state-codec";

// #1020: screen state lives in the URL. Pure codecs, tested without a router.
const schema = {
	f: urlParam.choice("f", ["all", "mine", "unread"], "all"),
	q: urlParam.text("q"),
	p: urlParam.int("p", 1, { min: 1 }),
	open: urlParam.optional("open"),
	hidden: urlParam.flag("hidden"),
	tags: urlParam.list("tags"),
	day: urlParam.date("day"),
};
const read = (search: string) => readUrlState(schema, new URLSearchParams(search));

describe("readUrlState (#1020)", () => {
	it("an empty URL reads every default", () => {
		expect(read("")).toEqual({
			f: "all",
			q: "",
			p: 1,
			open: null,
			hidden: false,
			tags: [],
			day: null,
		});
	});

	it("reads typed values", () => {
		expect(read("f=mine&q=ana&p=3&open=42&hidden=1&tags=a,b&day=2026-11-30")).toEqual({
			f: "mine",
			q: "ana",
			p: 3,
			open: "42",
			hidden: true,
			tags: ["a", "b"],
			day: "2026-11-30",
		});
	});

	it("an invalid value reads as the default, never throws", () => {
		expect(read("f=nope&p=abc&day=2026-13-45&tags=,,")).toMatchObject({
			f: "all",
			p: 1,
			day: null,
			tags: [],
		});
		expect(read("p=0").p).toBe(1);
	});
});

describe("writeUrlState (#1020)", () => {
	const write = (search: string, patch: Parameters<typeof writeUrlState<typeof schema>>[2]) =>
		writeUrlState(schema, new URLSearchParams(search), patch);

	it("a default leaves the URL; other owners' params stay", () => {
		const r = write("f=mine&novo=1&tab=x", { f: "all" });
		expect(r.params.toString()).toBe("novo=1&tab=x");
		expect(r.changed).toBe(true);
	});

	it("several params change in one write", () => {
		expect(write("", { f: "mine", p: 2, tags: ["a", "b"] }).params.toString()).toBe(
			"f=mine&p=2&tags=a%2Cb"
		);
	});

	it("typing replaces the history entry; a filter adds one", () => {
		expect(write("", { q: "an" }).replace).toBe(true);
		expect(write("", { f: "mine" }).replace).toBe(false);
		expect(write("", { q: "an", f: "mine" }).replace).toBe(false);
	});

	it("nothing changes when the value is already there", () => {
		expect(write("f=mine", { f: "mine" })).toMatchObject({ changed: false, replace: false });
	});
});

describe("urlParam.list", () => {
	const { parse, serialize } = schema.tags;

	it("reads back every value it wrote, commas and escapes included", () => {
		let values = [""];
		for (let length = 1; length <= 5; length++) {
			values = values.flatMap((v) => [..."%,25C"].map((c) => v + c));
			expect(values.find((v) => parse(serialize([v, "b"])).join("|") !== `${v}|b`)).toBeUndefined();
		}
		const list = ["ACME, Inc", "%,", "%2C", "%25", "%252C", "50% off"];
		const { params } = writeUrlState(schema, new URLSearchParams(), { tags: list });
		expect(read(params.toString()).tags).toEqual(list);
	});

	it("escapes a comma, and a % only where it would read as an escape", () => {
		expect(serialize(["ACME, Inc", "b"])).toBe("ACME%2C Inc,b");
		expect(serialize(["%2C", "%25"])).toBe("%252C,%2525");
	});

	it("reads and writes any other text as links saved before have it", () => {
		const text = "50% off,100%,%,%2c,%20,%E0%A4%A";
		expect(parse(text)).toEqual(["50% off", "100%", "%", "%2c", "%20", "%E0%A4%A"]);
		expect(serialize(parse(text))).toBe(text);
	});
});
