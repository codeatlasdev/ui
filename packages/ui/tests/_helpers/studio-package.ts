// The site imports the package by name. Unit tests run without a built `dist`, so the Svelte-free subpaths the
// studio uses are pointed at their source. Import this before anything under `site/src/components/theme`.
import { plugin } from "bun";

const color = await import("../../src/lib/utils/color.js");
const styles = await import("../../src/lib/theme/styles.js");
plugin({
	name: "studio-package-alias",
	setup(build) {
		build.module("@codeatlasdev/ui/utils/color", () => ({ exports: color, loader: "object" }));
		build.module("@codeatlasdev/ui/astro", () => ({ exports: styles, loader: "object" }));
		// Island code takes DESIGN_STYLES from the root (the astro entry pulls node:fs into the browser).
		build.module("@codeatlasdev/ui", () => ({ exports: styles, loader: "object" }));
	},
});
