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

	// The policy exists for a script somebody else put on the page: neither the attribute nor our first words let it in.
	it("vouches for the whole script of the shell, not for its attribute", async () => {
		const real = shellScript(true, 840, false);
		const fakes = [
			"<script data-ca-shell-script>alert(1)</script>",
			real.replace("</script>", ";alert(1)</script>"),
			real.replace(/null|false\)/, (m) => `alert(1),${m}`),
		];
		for (const fake of fakes) {
			const nonced = page(' nonce="r4nd0m"').replace("<body>", `<body>${fake}${real}`);
			const out = await transformPage(nonced, {});
			expect(out).toContain(fake);
			expect(out).toContain(real.replace("<script", '<script nonce="r4nd0m"'));
			const meta = `<meta http-equiv="content-security-policy" content="script-src 'sha256-kit='">`;
			const hashed = await transformPage(
				`<html><head>${meta}</head><body>${fake}</body></html>`,
				{}
			);
			expect(hashed.match(/sha256-/g)).toHaveLength(1);
		}
	});

	it("lists the script's hash in a prerendered page's policy (#2852)", async () => {
		const meta = `<meta http-equiv="content-security-policy" content="script-src 'self' 'sha256-kit='">`;
		const shell = `<html><head>${meta}</head><body>${shellScript()}</body></html>`;
		const out = await transformPage(shell, {});
		const body = shellScript().replace(/^<script[^>]*>|<\/script>$/g, "");
		const hash = new Bun.CryptoHasher("sha256").update(body).digest("base64");
		expect(out).toContain(`script-src 'sha256-${hash}' 'self' 'sha256-kit='`);
	});
});
