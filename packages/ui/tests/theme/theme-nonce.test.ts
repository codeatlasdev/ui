import { describe, expect, it } from "bun:test";
import { transformPage } from "./theme-handle.js";

const page = (script: string) =>
	`<html lang="en"><head></head><body><script${script}>start()</script></body></html>`;

describe("caThemeHandle under a nonce CSP (#2665)", () => {
	it("gives its script the nonce SvelteKit put on the page's scripts", async () => {
		const out = await transformPage(page(' nonce="r4nd0m+/="'), {});
		expect(out).toMatch(/<script nonce="r4nd0m\+\/=" id="ca-theme-init">/);
	});

	it("adds no nonce to a page without one", async () => {
		const out = await transformPage(page(""), {});
		expect(out).toContain('<script id="ca-theme-init">');
		expect(out).not.toContain("nonce=");
	});
});
