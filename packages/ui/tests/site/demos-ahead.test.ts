import { describe, expect, it } from "bun:test";
import { hydrateAhead } from "../../../../site/scripts/demos-ahead.ts";

// #2793: a demo that starts to hydrate on screen changes its height in front of the reader.
describe("demos hydrate one screen before they are read (#2793)", () => {
	it("gives every island of a page the margin, alone or inside a Demo", () => {
		const out = hydrateAhead(
			'<Demo title="A" src={A}><A client:visible /></Demo>\n\n  <B slot="before" client:visible/>\n<C client:visible label="x"></C>\n'
		);
		expect(out.match(/client:visible=\{\{ rootMargin: "100% 0px" \}\}/g)).toHaveLength(3);
		expect(out).toContain('<C client:visible={{ rootMargin: "100% 0px" }} label="x">');
	});

	it("leaves the code and the words a page shows, and an island that chose its own margin", () => {
		const text = [
			"Render it with `client:visible` in Astro, or client:visible in prose.",
			"```astro",
			"<Chart client:visible />",
			"```",
			'<D client:visible={{ rootMargin: "0px" }} />',
			"<E client:load />",
		].join("\n");
		expect(hydrateAhead(text)).toBe(text);
	});
});
