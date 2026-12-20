import { describe, expect, it } from "bun:test";
import { caUI } from "../../src/lib/integrations/astro/index.js";

const font = (src: string) => ({ fonts: { body: { family: "Open Sans", src } } });

describe("caUI font src (#1838)", () => {
	it("throws on a Vite dev-server path, naming the font and the fix", () => {
		// What `import f from "…woff2?url"` yields once `theme.ts` is loaded by `astro.config`: the build
		// writes it as is and copies no file, so the font 404s on every page.
		const src = "/@fs/home/app/node_modules/@fontsource/open-sans/files/latin.woff2";
		expect(() => caUI(font(src))).toThrow(/fonts\.body\.src .*\/@fs\/.*public\//);
		// A hoisted install inside the project root gives `/node_modules/…`, just as missing from the build.
		expect(() => caUI(font("/node_modules/@fontsource/open-sans/files/latin.woff2"))).toThrow(
			/public\//
		);
	});

	it("accepts a public path and an absolute URL", () => {
		expect(() => caUI(font("/fonts/open-sans.woff2"))).not.toThrow();
		expect(() => caUI(font("https://cdn.example.com/open-sans.woff2"))).not.toThrow();
	});
});
