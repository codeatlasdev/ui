import type { DocsNavGroup } from "../src/lib/components/Docs/types";

/** The first group of the docs nav matrices. */
export const gettingStartedGroup: DocsNavGroup = {
	label: "Getting started",
	items: [
		{ href: "/guide/intro", title: "Introduction" },
		{ href: "/guide/installation", title: "Installation" },
	],
};
