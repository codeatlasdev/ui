// What `look: "calm"` changes beyond the `--ca-calm` switch the components mix with.

import { cssBlock } from "../utils/palette-generator.js";

/**
 * The menu row under the keyboard: the selected fill and a 3:1 edge instead of a solid block in the ring colour.
 * On every scheme scope, so the values resolve there; zero specificity, so a theme's `highlight` colors win.
 */
export const CALM_HIGHLIGHT_CSS = cssBlock(
	":where(:root, [data-preset], [data-theme-scope], [data-ca-tokens])",
	{
		"--ca-highlight-bg": "var(--ca-action-selected)",
		"--ca-highlight-fg": "var(--ca-text-primary)",
		"--ca-highlight-danger": "var(--ca-semantic-error)",
		"--ca-highlight-edge": "var(--ca-border-width) solid var(--ca-outline-control)",
	}
);
