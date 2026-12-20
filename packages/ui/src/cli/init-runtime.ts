/**
 * What `init` adds that runs in the browser beyond the theme (#1855). The overlay-history bridge only when the app
 * already opens a history layer; never a client `<script>` in an Astro layout, whose site may ship no JavaScript.
 * Each one left out is printed as a note with the line to add.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isHiddenOrVendor, walkFiles } from "./paths.ts";

/** Components that open a modal layer with a history entry by default: the browser's Back closes them. */
const HISTORY_LAYERS = new Set([
	"AlertDialog",
	"CommandPalette",
	"Dialog",
	"Drawer",
	"Lightbox",
	"MasterDetail",
	"MobilePane",
	"Sheet",
]);
const IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@codeatlasdev\/ui["']/g;

/** True when a source under `src/` imports a history layer from the package root. */
export function usesHistoryLayers(root: string): boolean {
	const files = walkFiles(join(root, "src"), {
		skip: isHiddenOrVendor,
		test: (name) => /\.(svelte|ts|js)$/.test(name),
	});
	return files.some((file) =>
		[...readFileSync(file, "utf8").matchAll(IMPORT)].some((m) =>
			m[1].split(",").some((name) => HISTORY_LAYERS.has(name.trim().split(/\s+as\s+/)[0]))
		)
	);
}

export const KIT_HISTORY_NOTE =
	"No Dialog, Sheet or Drawer yet, so the root layout gets no <OverlayHistory />. Once the app opens one, mount `<OverlayHistory />` from @codeatlasdev/ui/kit in src/routes/+layout.svelte: the browser's Back (Android Back, the iOS edge swipe) then closes the top layer instead of leaving the page.";

export const ASTRO_RUNTIME_NOTE = `The layout gets no client <script>: a static page needs none. Add one before </body> when a page switches the theme, should follow the OS scheme live, or opens a Dialog or Sheet that Back should close:
          <script>
            import { bridgeOverlaysToHistory, colorScheme } from "@codeatlasdev/ui";
            colorScheme.init();
            bridgeOverlaysToHistory();
          </script>`;
