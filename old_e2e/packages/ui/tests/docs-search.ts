import type { DocsSearchEntry } from "../src/lib/components/Docs/types";

/** The index every DocsSearch test searches. */
export const entries: DocsSearchEntry[] = [
	{
		href: "/guide/start",
		title: "Getting started",
		section: "Guide",
		description: "Start here",
		headings: [{ text: "Installation", id: "installation" }],
		text: "install the package",
	},
	{
		href: "/api/messages",
		title: "Send message",
		section: "API",
		description: "Sending endpoint",
		headings: [],
		text: "webhook and QR code",
	},
	{
		href: "/api/webhooks",
		title: "Webhooks",
		section: "API",
		description: "Events",
		headings: [],
		// Accented on purpose: the "configuracao" query must match it (diacritic folding).
		text: "configuração of callbacks",
	},
];
