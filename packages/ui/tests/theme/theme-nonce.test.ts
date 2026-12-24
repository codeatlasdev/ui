import { describe, expect, it } from "bun:test";
import { shellScript } from "../../src/lib/components/AppShell/shell-script.js";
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

	it("gives the shell's stored-layout script the nonce too (#2852)", async () => {
		const shell = page(' nonce="r4nd0m"').replace("<body>", `<body>${shellScript()}`);
		const out = await transformPage(shell, {});
		const bare = out.match(/<script\b(?![^>]*\snonce=)[^>]*>/g);
		expect(bare).toBeNull();
	});
});
