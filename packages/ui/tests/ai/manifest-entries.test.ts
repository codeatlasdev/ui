import { describe, expect, it } from "bun:test";
import pkg from "../../package.json";
import { API_ENTRIES, PKG } from "../../scripts/manifest/paths.ts";

/** Entries with types that get_export leaves out on purpose: test and lint tooling, documented on their own pages. */
const TOOLING = /^\.\/(testing|rules)(\/|$)/;

describe("manifest entries (#2468)", () => {
	it("cover every entry point an app imports code from", () => {
		const code = Object.entries(pkg.exports).filter(
			([path, target]) => typeof target === "object" && "types" in target && !TOOLING.test(path)
		);
		expect(code.length).toBeGreaterThan(40);
		const missing = code
			.map(([path]) => PKG + path.slice(1))
			.filter((specifier) => !(specifier in API_ENTRIES));
		expect(missing).toEqual([]);
	});
});
