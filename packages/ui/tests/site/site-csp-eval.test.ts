import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// #1779: the 5.0.0 changelog demos ran the detectors in their frame with `win.Function(source)`. The site's CSP
// (site/public/_headers) has no 'unsafe-eval', so production threw an EvalError and the demo sat on "Checking…"
// forever; `atlas dev` serves no CSP, so it never showed there. While the policy forbids eval, no site code may build
// code from a string.
const ROOT = join(import.meta.dir, "../../../..");
const SITE = join(ROOT, "site/src");

describe("site code and the CSP", () => {
	const csp = readFileSync(join(ROOT, "site/public/_headers"), "utf8").match(
		/Content-Security-Policy: (.+)/
	)?.[1];

	// 'wasm-unsafe-eval' compiles WebAssembly only (Shiki's regex engine in CodeSnippet); it runs no string as JS.
	it("the policy still forbids eval", () => {
		expect(csp).toContain("script-src");
		expect(csp).not.toMatch(/'unsafe-eval'|'trusted-types-eval'/);
	});

	it("no site component or script builds code from a string", () => {
		const EVAL =
			/\bnew Function\b|\.Function\b|\bFunction\(|(?<![.\w])eval\(|\bsetTimeout\(\s*["'`]/;
		const offenders = [...new Bun.Glob("**/*.{svelte,ts,astro,js}").scanSync(SITE)].filter((f) =>
			EVAL.test(readFileSync(join(SITE, f), "utf8"))
		);
		expect(offenders).toEqual([]);
	});

	it("lets in what the demos and the templates load (#2789)", () => {
		const allowed = (kind: string) => (csp ?? "").match(new RegExp(`${kind} ([^;]+)`))?.[1] ?? "";
		const blocked = [...new Bun.Glob("{demos,templates}/**/*.{svelte,ts}").scanSync(SITE)].flatMap(
			(f) =>
				[
					...readFileSync(join(SITE, f), "utf8").matchAll(
						/\b(?:src|poster)(?:=|: )["'`](https:\/\/[^/"'`]+)/g
					),
				]
					.filter(([, host]) => !`${allowed("img-src")} ${allowed("media-src")}`.includes(host))
					.map(([, host]) => `${f}: ${host}`)
		);
		expect(blocked).toEqual([]);
		// The Turnstile demo: Cloudflare serves the script and the frame of the widget.
		for (const kind of ["script-src", "frame-src"])
			expect(allowed(kind), kind).toContain("https://challenges.cloudflare.com");
	});
});
