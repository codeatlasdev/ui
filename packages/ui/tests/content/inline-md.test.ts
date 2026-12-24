import { describe, expect, it } from "bun:test";
import { inlineMd, inlineValue } from "../../../../site/src/lib/inline-md.ts";

describe("inlineMd (#2801)", () => {
	it("renders code, links and bold instead of their marks", () => {
		expect(inlineMd("Pass `columns` to **every** [table](/docs/display/table/).")).toBe(
			'Pass <code data-short>columns</code> to <strong>every</strong> <a href="/docs/display/table/">table</a>.'
		);
		expect(inlineMd("See [`Select`](#select) and **`data`**")).toBe(
			'See <a href="#select"><code data-short>Select</code></a> and <strong><code data-short>data</code></strong>'
		);
	});

	it("escapes HTML in text, code and link targets", () => {
		expect(inlineMd('<img src=x onerror=alert(1)> `<button>` "a" & b')).toBe(
			"&lt;img src=x onerror=alert(1)&gt; <code data-short>&lt;button&gt;</code> &quot;a&quot; &amp; b"
		);
		expect(inlineMd('[x](/a"onmouseover=1)')).toBe('<a href="/a&quot;onmouseover=1">x</a>');
	});

	it("leaves a script address and unpaired marks as text", () => {
		expect(inlineMd("[x](javascript:alert) 2 ** 3 and a ` alone")).toBe(
			"[x](javascript:alert) 2 ** 3 and a ` alone"
		);
	});

	it("reads no marks inside code", () => {
		expect(inlineMd("`**kwargs` and `[a](/b)`")).toBe(
			"<code data-short>**kwargs</code> and <code data-short>[a](/b)</code>"
		);
	});

	it("wraps a plain type in code and renders one that marks its own", () => {
		expect(inlineValue("Item[]")).toBe("<code data-short>Item[]</code>");
		expect(inlineValue("`sm` or `md`")).toBe(
			"<code data-short>sm</code> or <code data-short>md</code>"
		);
	});
});
