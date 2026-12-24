import type { DocsSearchEntry } from "@codeatlasdev/ui";

/** Props every site header shares, whatever the page: one brand label, one search index. */
export const siteHeader = {
	brandLabel: "CodeAtlas UI, home",
	searchText: {
		placeholder: "e.g. date picker, dark mode, sign in",
		hint: "Search components, guides and page templates.",
		suggestions: [
			{ label: "DataTable", href: "/docs/display/data-table/" },
			{ label: "Dialog", href: "/docs/feedback/dialog/" },
			{ label: "Theming", href: "/docs/getting-started/theming/" },
			{ label: "All components", href: "/gallery/" },
		],
	},
	searchIndex: (): Promise<DocsSearchEntry[]> => fetch("/search-index.json").then((r) => r.json()),
};
