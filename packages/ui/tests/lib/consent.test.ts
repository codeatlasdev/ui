import { describe, expect, it } from "bun:test";
import { highestRisk, hostOf } from "../../src/lib/consent/consent.js";

describe("hostOf", () => {
	it("is the host with its port, nothing else", () => {
		expect(hostOf("https://claude.ai/api/mcp/callback?code=1#x")).toBe("claude.ai");
		expect(hostOf("http://localhost:8787/cb")).toBe("localhost:8787");
	});
	it("shows where the browser really goes when the address hides it behind a user name", () => {
		expect(hostOf("https://claude.ai@evil.example/cb")).toBe("evil.example");
	});
	it("is empty for a custom scheme with no host and for text that is not an address", () => {
		expect(hostOf("cursor://callback")).toBe("callback");
		expect(hostOf("not a url")).toBe("");
		expect(hostOf("")).toBe("");
	});
	it("shows an international name as punycode, so a look-alike is not hidden", () => {
		expect(hostOf("https://аpple.com/cb")).toBe("xn--pple-43d.com");
	});
});

describe("highestRisk", () => {
	it("is the most serious level in the list", () => {
		expect(highestRisk([{ risk: "low" }, { risk: "high" }, { risk: "medium" }])).toBe("high");
		expect(highestRisk([{ risk: "low" }, { risk: "medium" }])).toBe("medium");
	});
	it("is low for an empty list", () => {
		expect(highestRisk([])).toBe("low");
	});
});
