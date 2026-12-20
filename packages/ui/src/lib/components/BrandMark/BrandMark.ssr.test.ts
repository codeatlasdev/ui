import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import { brand } from "../../../../tests/seo/brand-fixture";
import { SPLASH_SERVER_HTML } from "../../../../tests/seo/splash-fixture";
import PrintMark from "../PrintMark/PrintMark.svelte";
import SplashScreen from "../SplashScreen/SplashScreen.svelte";
import BrandMark from "./BrandMark.svelte";

describe("brand marks on the server", () => {
	it("BrandMark mood=printing is in the HTML with its mood, stagger and glyph attributes", () => {
		const { body } = render(BrandMark, { props: { brand, mood: "printing" } });
		expect(body).toContain('data-mood="printing"');
		expect(body).toContain('data-role="bar"');
		expect(body).toContain('data-order="4"');
		expect(body).toContain("--ca-glyph-rank:4");
		expect(body).toContain('aria-hidden="true"');
		expect(body.match(/<path/g)).toHaveLength(7);
	});

	it("BrandMark with a label is role=img in the HTML", () => {
		const { body } = render(BrandMark, { props: { brand, label: "Acme" } });
		expect(body).toContain('role="img"');
		expect(body).toContain('aria-label="Acme"');
	});

	it("PrintMark draws the five bars and nothing else", () => {
		const { body } = render(PrintMark, { props: { brand } });
		expect(body.match(/<path/g)).toHaveLength(5);
		expect(body).not.toContain('data-role="letter"');
		expect(body).toContain('aria-hidden="true"');
	});

	it("SplashScreen writes the markup the hydration test starts from", () => {
		const { body } = render(SplashScreen, { props: { ready: false } });
		expect(body.replace(/ svelte-\w+/g, "")).toBe(SPLASH_SERVER_HTML);
	});

	it("SplashScreen with seeded writes no node", () => {
		expect(render(SplashScreen, { props: { seeded: true } }).body).not.toContain("ca-splash");
	});
});
