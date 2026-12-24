import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import { caUI } from "@codeatlasdev/ui/astro";
import { defineConfig } from "astro/config";
import { cpuCap } from "../scripts/lib/cpu-cap.ts";
import { changelogPosts } from "./scripts/changelog-integration.ts";
import { demosAhead } from "./scripts/demos-ahead.ts";
import { fsAllow } from "./scripts/fs-allow.ts";
import { islandPreload } from "./scripts/island-preload.ts";
import { ogCards } from "./scripts/og-integration.ts";
import { pageCheck } from "./scripts/page-check.ts";
import { pageShots } from "./scripts/page-shots.ts";
import { sitemapRules } from "./scripts/sitemap-rules.ts";
import { stageDemos } from "./scripts/stage-demos.ts";
import { THEME_BOOT_HEAD } from "./scripts/theme-boot.ts";
import { caCodeCopy } from "./src/lib/rehype-code-copy.ts";
import { caTables } from "./src/lib/rehype-tables.ts";
import { theme } from "./src/theme.ts";

const stage = stageDemos();

export default defineConfig({
	site: "https://ui.codeatlas.com.br",
	output: "static",
	trailingSlash: "always",
	integrations: [
		svelte(),
		mdx(),
		caUI(theme, { head: THEME_BOOT_HEAD, styles: "used" }),
		sitemap(sitemapRules),
		// The cards of the home page and the templates show these pictures.
		pageShots(),
		ogCards(),
		changelogPosts(),
		islandPreload(),
		pageCheck(),
	],
	markdown: {
		// Astro's default processor, with two HAST plugins: tables get the package's phone layout and a named scroll
		// region (#1738), code blocks get a Copy button (#2801). MDX renders through the same processor.
		processor: satteri({ hastPlugins: [caTables, caCodeCopy] }),
		shikiConfig: {
			themes: { light: "github-light-high-contrast", dark: "github-dark-high-contrast" },
			// Emit both palettes as vars; site.css picks one with light-dark() per context.
			defaultColor: false,
		},
	},
	// The styles are files the browser keeps: written into every page they were 700 KB of each one (#2769).
	build: { inlineStylesheets: "auto" },
	// 1,142 pages one at a time were 1 min 40 s of a build that takes 2 min 45 s.
	experimental: { parallelPrerender: { workers: cpuCap() } },
	vite: {
		plugins: [demosAhead(), stage.plugin],
		resolve: { alias: { "~": new URL("./src", import.meta.url).pathname } },
		// Dependencies linked from a package store outside the repo (scripts/fs-allow.ts).
		server: { fs: { allow: fsAllow(new URL(".", import.meta.url).pathname) } },
		// A font under 4 kB would be inlined as `data:`, which the CSP (`font-src 'self'`, public/_headers) refuses:
		// the JetBrains Mono latin-ext subset was blocked on every page (#1779). Fonts always ship as files.
		// The same for a style sheet a gallery demo loads (scripts/stage-demos.ts).
		build: {
			assetsInlineLimit: (file) =>
				file.endsWith(".woff2") || stage.keepsFile(file) ? false : undefined,
		},
	},
});
