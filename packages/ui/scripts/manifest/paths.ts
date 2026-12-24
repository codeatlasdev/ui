/** Locations, entry points and URLs every manifest module shares. */
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const LIB = join(ROOT, "src/lib");
export const PKG = "@codeatlasdev/ui";
export const DOCS_DIR = resolve(ROOT, "../../site/src/content/docs");
export const DEMOS_DIR = resolve(ROOT, "../../site/src/demos");
export { API, API_DIR, API_PATHS, apiUrl, SITE } from "../../src/cli/agent-guide.ts";

/** Public entry points: import specifier → entry file under src/lib. */
export const ENTRIES: Record<string, string> = {
	[PKG]: "index.ts",
	[`${PKG}/charts`]: "charts/index.ts",
	[`${PKG}/map`]: "map/index.ts",
	[`${PKG}/map/interact`]: "map/interact/index.ts",
	[`${PKG}/map/layers`]: "map/layers/index.ts",
	[`${PKG}/map/points`]: "map/points/index.ts",
	[`${PKG}/media/extras`]: "media/extras/index.ts",
	[`${PKG}/sound`]: "sound/index.ts",
	[`${PKG}/motion`]: "motion/index.ts",
	[`${PKG}/table`]: "components/DataTable/index.ts",
	[`${PKG}/code`]: "components/CodeSnippet/index.ts",
	[`${PKG}/forms`]: "forms/index.ts",
	[`${PKG}/calendar`]: "calendar/index.ts",
	[`${PKG}/canvas`]: "canvas/index.ts",
	[`${PKG}/canvas/flow`]: "canvas/flow/index.ts",
	[`${PKG}/canvas/layout`]: "canvas/layout/index.ts",
	[`${PKG}/canvas/export`]: "canvas/export.ts",
	[`${PKG}/canvas/board`]: "canvas/board/index.ts",
	[`${PKG}/canvas/yjs`]: "canvas/yjs/index.ts",
	[`${PKG}/media`]: "media/index.ts",
	[`${PKG}/commerce`]: "commerce/index.ts",
	[`${PKG}/qr`]: "qr/index.ts",
	[`${PKG}/chat`]: "chat/index.ts",
	[`${PKG}/chat/testing`]: "chat/testing/index.ts",
	[`${PKG}/social`]: "social/index.ts",
	[`${PKG}/consent`]: "consent/index.ts",
	[`${PKG}/feedback`]: "feedback/index.ts",
	[`${PKG}/room`]: "room/index.ts",
	[`${PKG}/window`]: "window/index.ts",
	[`${PKG}/scene`]: "scene/index.ts",
	[`${PKG}/offline`]: "offline/index.ts",
	[`${PKG}/markdown`]: "markdown/index.ts",
	[`${PKG}/content`]: "content/index.ts",
	[`${PKG}/editor`]: "editor/index.ts",
	[`${PKG}/shell/sidebar`]: "shell/sidebar.ts",
	[`${PKG}/print`]: "print/viewer.ts",
};

/** Entries whose non-component exports are documented: specifier → source file (mirrors package.json#exports). */
export const API_ENTRIES: Record<string, string> = {
	...ENTRIES,
	[`${PKG}/kit`]: "kit/index.ts",
	[`${PKG}/brand`]: "brand-model.ts",
	[`${PKG}/static`]: "static/index.ts",
	[`${PKG}/static/carousel`]: "static/carousel.ts",
	[`${PKG}/static/carousel-controls`]: "static/carousel-controls.ts",
	[`${PKG}/static/form-honeypot`]: "static/form-honeypot.ts",
	[`${PKG}/static/sections`]: "static/sections.ts",
	[`${PKG}/vite`]: "integrations/vite.ts",
	[`${PKG}/astro`]: "integrations/astro/index.ts",
	[`${PKG}/pwa`]: "pwa/index.ts",
	[`${PKG}/pdf`]: "pdf/index.ts",
	[`${PKG}/agent`]: "agent/index.ts",
	[`${PKG}/state`]: "state/index.ts",
	[`${PKG}/resource`]: "resource/index.ts",
	[`${PKG}/resource/refresh`]: "resource/refresh.svelte.ts",
	[`${PKG}/actions`]: "actions/index.ts",
	[`${PKG}/seo`]: "seo/index.ts",
	[`${PKG}/seo/feeds`]: "seo/feeds.ts",
	[`${PKG}/seo/og`]: "seo/og-satori.ts",
	[`${PKG}/seo/aeo`]: "seo/aeo.ts",
	[`${PKG}/analytics`]: "analytics/index.ts",
	[`${PKG}/tokens`]: "tokens/index.ts",
	[`${PKG}/utils/palette-generator`]: "utils/palette-generator.ts",
	[`${PKG}/utils/color`]: "utils/color.ts",
	[`${PKG}/utils/money`]: "utils/money.ts",
	[`${PKG}/utils/format`]: "utils/format.ts",
	[`${PKG}/utils/app-badge`]: "utils/app-badge.ts",
	[`${PKG}/offline/worker`]: "offline/worker.ts",
	[`${PKG}/offline/worker-data`]: "offline/worker-data.ts",
};
