import { describe, expect, test } from "bun:test";
import { frameDemo } from "../../../../site/src/lib/demo-links.ts";

const from = "https://ui.codeatlas.com.br/docs/layout/app-shell/";

describe("a live demo inside a docs page", () => {
	test("brings no second h1 and no second main, and keeps their classes and text", () => {
		const out = frameDemo(
			'<main class="ca-auth__col" id="main"><h1 class="t">Deals</h1><h10></h10></main>',
			from
		);
		expect(out).not.toMatch(/<\/?(h1|main)[\s>]/);
		expect(out).toContain('<div role="heading" aria-level="3" class="t">Deals</div>');
		expect(out).toContain('<div class="ca-auth__col">'); // the page's own `main` keeps the only `id="main"`
		expect(out).toContain("<h10></h10>");
	});

	test("a crawler is told to leave the links that lead nowhere, and only those", () => {
		const out = frameDemo(
			'<a href="/app/dashboard">a</a><a class="x" href="/settings" rel="me">b</a><a href="/docs/layout/screen/">c</a><a href="#top">d</a><a href="https://example.com/x">e</a>',
			from
		);
		expect(out).toContain('<a rel="nofollow" href="/app/dashboard">');
		expect(out).toContain('<a class="x" href="/settings" rel="me nofollow">');
		expect(out.match(/nofollow/g)).toHaveLength(2);
	});
});
