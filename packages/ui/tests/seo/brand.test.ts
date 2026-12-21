import { afterAll, describe, expect, it, spyOn } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { runBrandCommand } from "../../src/cli/brand.ts";
import {
	brandUrls,
	caBrandPlugin,
	generateBrand,
	renderMark,
	resolveBrand,
	resvgOptions,
} from "../../src/lib/integrations/brand.js";
import { iconLinks, ogCard } from "../../src/lib/seo/index.js";
import { oklchToHex } from "../../src/lib/utils/palette-generator.js";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const MARK =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><!-- note --><path stroke="{{ink}}" d="M2 2h28"/><path fill="{{spark}}" d="M10 10h8v8z"/></svg>';
const theme = {
	presets: [
		{ id: "tokyo", color: "#7aa2f7" as const, colors: { light: { brand: "#34548a" as const } } },
	],
	defaultPreset: "tokyo",
};

describe("resolveBrand", () => {
	it("returns the default preset's literal colors for both schemes", () => {
		const b = resolveBrand(theme);
		expect(b.light.spark).toBe("#34548a");
		for (const c of [b.light, b.dark])
			for (const v of Object.values(c)) expect(v).toMatch(/^#[0-9a-f]{6}$/);
		expect(b.dark.spark).not.toBe(b.light.spark);
	});

	it("follows the preset: amber (default) is not tokyo", () => {
		expect(resolveBrand({}).light.spark).not.toBe(resolveBrand(theme).light.spark);
	});
});

describe("renderMark", () => {
	it("fills both placeholders and drops comments", () => {
		const svg = renderMark(MARK, { ink: "#111111", spark: "#222222" });
		expect(svg).toContain('stroke="#111111"');
		expect(svg).toContain('fill="#222222"');
		expect(svg).not.toContain("{{");
		expect(svg).not.toContain("<!--");
	});

	it("rejects a mark with a literal color or a missing placeholder", () => {
		expect(() =>
			renderMark(MARK.replace('d="M2 2h28"', 'd="M2 2h28" fill="#000"'), { ink: "#1", spark: "#2" })
		).toThrow(/literal colors/);
		expect(() => renderMark("<svg/>", { ink: "#1", spark: "#2" })).toThrow(/placeholders/);
	});
});

describe("generateBrand", () => {
	it("writes the hashed icon set; inputs, not pixels, decide the hash", async () => {
		const run = async (mark: string) => {
			const outDir = tmpDir("brand-");
			const assets = await generateBrand({ mark, theme, outDir, name: "T" });
			return { assets, outDir };
		};
		const a = await run(MARK);
		const again = await run(MARK);
		const changed = await run(MARK.replace("M2 2h28", "M2 3h28"));
		expect(again.assets.hash).toBe(a.assets.hash);
		expect(changed.assets.hash).not.toBe(a.assets.hash);
		const files = readdirSync(a.outDir).sort();
		expect(files).toEqual(
			[
				`apple-touch-icon.${a.assets.hash}.png`,
				`favicon-32.${a.assets.hash}.png`,
				`favicon.${a.assets.hash}.ico`,
				`favicon.${a.assets.hash}.svg`,
				`icon-192.${a.assets.hash}.png`,
				`icon-512.${a.assets.hash}.png`,
				`manifest.${a.assets.hash}.webmanifest`,
				`maskable-512.${a.assets.hash}.png`,
			].sort()
		);
		const png = readFileSync(join(a.outDir, `apple-touch-icon.${a.assets.hash}.png`));
		expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
		expect(readFileSync(join(a.outDir, `favicon.${a.assets.hash}.svg`), "utf8")).toContain(
			"#34548a"
		);
	});
});

describe("generated web app manifest (#206)", () => {
	const manifestOf = async (t: typeof theme & { defaultScheme?: "light" | "dark" | "system" }) => {
		const outDir = tmpDir("brand-");
		const assets = await generateBrand({ mark: MARK, theme: t, outDir, name: "Tokyo App" });
		return JSON.parse(readFileSync(join(outDir, `manifest.${assets.hash}.webmanifest`), "utf8"));
	};

	it("is installable: standalone, with a stable id and a scope", async () => {
		const m = await manifestOf(theme);
		expect(m.display).toBe("standalone");
		expect(m.id).toBe("/");
		expect(m.scope).toBe("/");
		expect(m.start_url).toBe("/");
	});

	it("takes theme and background colors from the default scheme", async () => {
		const brand = resolveBrand(theme);
		const dark = await manifestOf({ ...theme, defaultScheme: "dark" });
		expect(dark.theme_color).toBe(brand.dark.surface);
		expect(dark.background_color).toBe(brand.dark.surface);
		const light = await manifestOf({ ...theme, defaultScheme: "light" });
		expect(light.theme_color).toBe(brand.light.surface);
		expect(light.background_color).toBe(brand.light.surface);
		expect(brand.dark.surface).not.toBe(brand.light.surface);
	});

	it("`system` (what init scaffolds) counts as dark, like manifest(), and renames the icons only when the color changes", async () => {
		const brand = resolveBrand(theme);
		const system = await manifestOf({ ...theme, defaultScheme: "system" });
		expect(system.theme_color).toBe(brand.dark.surface);
		const url = (s: "light" | "dark" | "system") =>
			brandUrls({ mark: MARK, theme: { ...theme, defaultScheme: s }, name: "Tokyo App" }).hash;
		expect(url("system")).toBe(url("dark"));
		expect(url("light")).not.toBe(url("dark"));
	});
});

describe("manifest contract fields (#1187)", () => {
	const SHORTCUTS = [
		{ name: "Orders", short_name: "Orders", url: "/orders?source=pwa" },
		{ name: "Cart", url: "/cart" },
	];
	const SCREENSHOTS = [
		{
			src: "/shots/narrow.png",
			sizes: "540x960",
			type: "image/png",
			form_factor: "narrow" as const,
		},
		{ src: "/shots/wide.png", sizes: "1280x720", type: "image/png", form_factor: "wide" as const },
	];
	const full = {
		id: "/app",
		start_url: "/?source=pwa",
		display_override: ["window-controls-overlay", "standalone"],
		launch_handler: { client_mode: "focus-existing" as const },
		handle_links: "preferred" as const,
		categories: ["shopping"],
		shortcuts: SHORTCUTS,
		screenshots: SCREENSHOTS,
	};
	/** A project directory whose `static/` holds the listed files; `outDir` is `static/brand`. */
	const site = (files: string[]) => {
		const root = tmpDir("brand-site-");
		for (const f of files) {
			mkdirSync(dirname(join(root, "static", f)), { recursive: true });
			writeFileSync(join(root, "static", f), "x");
		}
		return join(root, "static/brand");
	};
	const run = async (
		manifest: Parameters<typeof generateBrand>[0]["manifest"],
		outDir?: string
	) => {
		const dir = outDir ?? site(["shots/narrow.png", "shots/wide.png"]);
		const assets = await generateBrand({ mark: MARK, theme, outDir: dir, name: "T", manifest });
		return JSON.parse(readFileSync(join(dir, `manifest.${assets.hash}.webmanifest`), "utf8"));
	};

	it("writes every field of the contract, and keeps the installable defaults", async () => {
		const m = await run(full);
		expect(m).toMatchObject({
			id: "/app",
			start_url: "/?source=pwa",
			scope: "/",
			display: "standalone",
			display_override: ["window-controls-overlay", "standalone"],
			launch_handler: { client_mode: "focus-existing" },
			handle_links: "preferred",
			categories: ["shopping"],
			shortcuts: SHORTCUTS,
			screenshots: SCREENSHOTS,
		});
		expect(m.icons).toHaveLength(3);
	});

	it("without the option the manifest and the file names are what they were", async () => {
		const o = { mark: MARK, theme, name: "T" };
		expect(brandUrls({ ...o, manifest: undefined })).toEqual(brandUrls(o));
		const m = await run(undefined, tmpDir("brand-"));
		for (const key of [
			"display_override",
			"launch_handler",
			"handle_links",
			"shortcuts",
			"screenshots",
			"categories",
		])
			expect(m).not.toHaveProperty(key);
		expect(m.id).toBe("/");
	});

	it("a changed manifest renames every file, so /brand can stay immutable", () => {
		const o = { mark: MARK, theme, name: "T" };
		expect(brandUrls({ ...o, manifest: full }).hash).not.toBe(brandUrls(o).hash);
		expect(brandUrls({ ...o, manifest: full }).hash).toBe(
			brandUrls({ ...o, manifest: { ...full } }).hash
		);
		expect(brandUrls({ ...o, manifest: { ...full, handle_links: "auto" } }).hash).not.toBe(
			brandUrls({ ...o, manifest: full }).hash
		);
	});

	it("rejects a shortcut outside the scope, on another origin or without a path", async () => {
		const m = (url: string) =>
			run({ scope: "/app/", shortcuts: [{ name: "X", url }] }, tmpDir("brand-"));
		await expect(m("/other")).rejects.toThrow(/shortcut.*\/other.*scope/i);
		await expect(m("https://evil.example/app/x")).rejects.toThrow(/shortcut/i);
		await expect(m("/app/x")).resolves.toBeDefined();
	});

	it("checks each shortcut against the app's routes when they are given", async () => {
		const routes = ["/", "/orders", "/cart"];
		await expect(run({ routes, shortcuts: SHORTCUTS })).resolves.toBeDefined();
		await expect(
			run({ routes, shortcuts: [{ name: "Gone", url: "/missing?source=pwa" }] })
		).rejects.toThrow(/shortcut.*\/missing.*route/i);
	});

	it("every screenshot must exist in the public directory", async () => {
		await expect(run({ screenshots: SCREENSHOTS }, site(["shots/narrow.png"]))).rejects.toThrow(
			/screenshot.*\/shots\/wide\.png/i
		);
		await expect(run({ screenshots: SCREENSHOTS }, site([]))).rejects.toThrow(/screenshot/i);
	});

	it("a screenshot inside outDir is refused: outDir is emptied first", async () => {
		await expect(
			run({ screenshots: [{ src: "/brand/a.png", sizes: "1x1" }] }, site(["brand/a.png"]))
		).rejects.toThrow(/outDir|emptied/i);
	});

	it("caBrandPlugin passes the manifest option through", async () => {
		const root = project({
			"src/brand/mark.svg": MARK,
			"static/shots/narrow.png": "x",
			"static/shots/wide.png": "x",
		});
		const plugin = caBrandPlugin({ theme, name: "T", manifest: full });
		(plugin.configResolved as (c: { root: string }) => void)({ root });
		await (plugin.buildStart as () => Promise<void>)();
		const file = readdirSync(join(root, "static/brand")).find((f) => f.endsWith(".webmanifest"));
		expect(
			JSON.parse(readFileSync(join(root, "static/brand", file ?? ""), "utf8")).launch_handler
		).toEqual({
			client_mode: "focus-existing",
		});
	});
});

describe("iconLinks / ogCard", () => {
	it("links only what it is given and escapes attributes", () => {
		const out = iconLinks({ favicon: '/a"b.svg', appleTouch: "/t.png" });
		expect(out).toContain('href="/a&quot;b.svg"');
		expect(out).toContain('rel="apple-touch-icon"');
		expect(out).not.toContain("manifest");
		expect(out).not.toContain('sizes="48x48"');
	});

	it("escapes user text in the card", () => {
		const html = ogCard({
			title: "<script>x</script>",
			siteName: "S",
			mark: "<svg/>",
			colors: { ink: "#111111", spark: "#222222", surface: "#333333" },
		});
		expect(html).not.toContain("<script>");
		expect(html).toContain("&lt;script&gt;");
		expect(html).toContain("1200px");
	});

	it("sets the document language from `lang`, default en, escaped (#144)", () => {
		const base = {
			title: "Manda. Chega.",
			siteName: "S",
			mark: "<svg/>",
			colors: { ink: "#111111", spark: "#222222", surface: "#333333" },
		};
		expect(ogCard(base)).toContain('<html lang="en">');
		expect(ogCard({ ...base, lang: "pt-BR" })).toContain('<html lang="pt-BR">');
		expect(ogCard({ ...base, lang: 'x"><script>' })).not.toContain("<script>");
	});
});

describe("resvgOptions", () => {
	// resvg loads every system font per render by default: ~450 ms each on Windows, so one icon set
	// took ~2.7 s and the generateBrand test timed out there (#120). A mark without text needs none.
	it("loads system fonts only for an SVG with text (#120)", () => {
		expect(resvgOptions(MARK, 32).font?.loadSystemFonts).toBe(false);
		const withText = MARK.replace("</svg>", '<text x="4" y="20">A</text></svg>');
		expect(resvgOptions(withText, 32).font?.loadSystemFonts).toBe(true);
		expect(resvgOptions(MARK, 180).fitTo).toEqual({ mode: "width", value: 180 });
	});
});

describe("recipes from the Node-safe vite entry (#148)", () => {
	it("exports designStyle, DESIGN_STYLES and mergeTheme", async () => {
		const vite = await import("../../src/lib/integrations/vite.js");
		expect(typeof vite.designStyle).toBe("function");
		expect(Object.keys(vite.DESIGN_STYLES)).toContain("liquid");
		expect(vite.designStyle("liquid", { defaultPreset: "x" }).defaultPreset).toBe("x");
		expect(typeof vite.mergeTheme).toBe("function");
	});

	it("is the entry the theming guide and init tell users to import from", () => {
		const theming = readFileSync(
			join(import.meta.dir, "../../../../site/src/content/docs/getting-started/theming.mdx"),
			"utf8"
		);
		expect(theming).toContain('import { designStyle } from "@codeatlasdev/ui/vite";');
		expect(theming).not.toContain('import { designStyle } from "@codeatlasdev/ui/astro";');
		const init = readFileSync(join(import.meta.dir, "../../src/cli/init-shared.ts"), "utf8");
		expect(init).toContain("designStyle");
		expect(init).toContain("@codeatlasdev/ui/vite");
	});
});

const project = (files: Record<string, string>) => {
	const root = tmpDir("brand-proj-");
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	return root;
};

describe("brand module on a fresh clone (#141)", () => {
	it("brandUrls returns the URLs generateBrand writes, without rendering", async () => {
		const o = { mark: MARK, theme, name: "T" };
		const urls = brandUrls(o);
		const assets = await generateBrand({ ...o, outDir: tmpDir("brand-") });
		expect(urls).toEqual(assets);
	});

	it("caBrandPlugin writes src/generated/brand.ts at configResolved, before any build", () => {
		const root = project({ "src/brand/mark.svg": MARK });
		const plugin = caBrandPlugin({ theme, name: "T" });
		(plugin.configResolved as (c: { root: string }) => void)({ root });
		const mod = readFileSync(join(root, "src/generated/brand.ts"), "utf8");
		expect(mod).toContain("export const brand =");
		expect(mod).toContain(brandUrls({ mark: MARK, theme, name: "T" }).favicon);
		expect(existsSync(join(root, "static/brand"))).toBe(false);
	});

	it("caBrandPlugin leaves the module alone when there is no mark", () => {
		const root = project({});
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		(caBrandPlugin().configResolved as (c: { root: string }) => void)({ root });
		warn.mockRestore();
		expect(existsSync(join(root, "src/generated/brand.ts"))).toBe(false);
	});

	it("the brand CLI renders the icons and the module from a theme file", async () => {
		const root = project({
			"src/brand/mark.svg": MARK,
			"src/lib/theme.js": `export const theme = ${JSON.stringify(theme)};`,
		});
		const code = await runBrandCommand(root, {
			theme: "src/lib/theme.js",
			name: "T",
			log: () => {},
		});
		expect(code).toBe(0);
		const mod = readFileSync(join(root, "src/generated/brand.ts"), "utf8");
		const { hash } = brandUrls({ mark: MARK, theme, name: "T" });
		expect(mod).toContain(hash);
		expect(readdirSync(join(root, "static/brand"))).toContain(`favicon.${hash}.svg`);
	});

	it("the brand CLI fails clearly when the mark is missing", async () => {
		const root = project({});
		expect(await runBrandCommand(root, { log: () => {} })).toBe(1);
	});
});

describe("devTint (#1096)", () => {
	const TINT = "#e11d48";
	type Env = { command: "serve" | "build"; mode: string; isPreview?: boolean };
	const dev: Env = { command: "serve", mode: "development" };
	const build: Env = { command: "build", mode: "production" };
	const preview: Env = { command: "serve", mode: "production", isPreview: true };
	const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

	/** Drives the plugin as Vite does (config, configResolved, buildStart); returns what it wrote. */
	const run = async (env: Env, devTint?: string) => {
		const root = project({ "src/brand/mark.svg": MARK });
		const plugin = caBrandPlugin({ theme, name: "T", devTint });
		(plugin.config as (c: object, e: Env) => unknown)({}, env);
		(plugin.configResolved as (c: { root: string }) => void)({ root });
		await (plugin.buildStart as () => Promise<void>)();
		const out = join(root, "static/brand");
		const files: Record<string, string> = {};
		for (const f of readdirSync(out)) files[f] = sha(readFileSync(join(out, f)));
		const module = readFileSync(join(root, "src/generated/brand.ts"), "utf8");
		const url = (key: string) => module.match(new RegExp(`"${key}": "/brand/([^"]+)"`))?.[1] ?? "";
		const svg = readFileSync(join(out, url("favicon")), "utf8");
		return { files, module, svg, ico: files[url("ico")], png: files[url("favicon32")] };
	};

	it("vite dev serves the tinted favicon", async () => {
		const [tinted, plain] = await Promise.all([run(dev, TINT), run(build)]);
		expect(tinted.svg).toContain(`--ink:${TINT};--spark:${TINT}`);
		expect(tinted.svg).not.toContain(resolveBrand(theme).light.spark);
		// Browsers without SVG favicons read the ICO / PNG: those carry the tint too.
		expect(tinted.ico).not.toBe(plain.ico);
		expect(tinted.png).not.toBe(plain.png);
	});

	it("build and preview stay byte for byte", async () => {
		const plain = await run(build);
		for (const env of [build, preview]) {
			const tinted = await run(env, TINT);
			expect(tinted.module).toBe(plain.module);
			expect(tinted.files).toEqual(plain.files);
		}
	});

	it("no devTint: dev writes what build does", async () => {
		const [a, b] = await Promise.all([run(dev), run(build)]);
		expect(a.module).toBe(b.module);
		expect(a.files).toEqual(b.files);
	});

	it("takes #rgb and oklch(), rejects names", () => {
		const hash = (tint: string) => brandUrls({ mark: MARK, theme, tint }).hash;
		expect(hash("#E1D")).toBe(hash("#ee11dd"));
		expect(hash("oklch(0.6 0.2 20)")).toBe(hash(oklchToHex("oklch(0.6 0.2 20)")));
		expect(hash("#ee11dd")).not.toBe(brandUrls({ mark: MARK, theme }).hash);
		const plugin = caBrandPlugin({ theme, devTint: "tomato" });
		(plugin.config as (c: object, e: Env) => unknown)({}, dev);
		const root = project({ "src/brand/mark.svg": MARK });
		expect(() => (plugin.configResolved as (c: { root: string }) => void)({ root })).toThrow(
			/devTint/
		);
	});
});
