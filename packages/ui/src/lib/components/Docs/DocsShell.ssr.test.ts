import { describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import DocsShell from "./DocsShell.svelte";

const groups = [
	{ label: "Guides", items: [{ href: "/a/", title: "A" }] },
	{ label: "Inputs", items: [{ href: "/b/", title: "B" }] },
	{ label: "Data", items: [{ href: "/c/", title: "C" }] },
];
const snippet = createRawSnippet(() => ({ render: () => "<span>x</span>" }));

/** The server's page as a browser has it before any module runs: its HTML, then its inline scripts. */
function firstPaint(platform: string, stored: Record<string, string> | null) {
	const { body } = render(DocsShell, {
		props: {
			sections: [{ id: "docs", label: "Docs", href: "/docs/" }],
			active: "docs",
			groups,
			pathname: "/b/",
			collapsibleNav: true,
			searchIndex: [],
			onnavigate: () => {},
			brand: snippet,
			children: snippet,
		},
	});
	const page = new Window();
	page.document.body.innerHTML = body;
	const sessionStorage = {
		getItem: (key: string) => {
			if (!stored) throw new Error("private mode");
			return stored[key] ?? null;
		},
	};
	for (const script of page.document.querySelectorAll("script")) {
		new Function("document", "navigator", "sessionStorage", script.textContent ?? "")(
			{ currentScript: script },
			{ platform },
			sessionStorage
		);
	}
	const open = [...page.document.querySelectorAll(".ca-docs-sidebar details")].map((d) =>
		d.hasAttribute("open")
	);
	const hint = page.document.querySelector(".ca-docs-search-btn kbd")?.textContent?.trim();
	return { open, hint };
}

describe("DocsShell before hydration", () => {
	it("has the groups left open, and the current page's, in the first frame", () => {
		const stored = { "ca-docs-nav:Docs": JSON.stringify(["Guides"]) };
		expect(firstPaint("Win32", stored).open).toEqual([true, true, false]);
	});

	it("shows the current page's group alone when storage is refused", () => {
		expect(firstPaint("Win32", null).open).toEqual([false, true, false]);
	});

	it("names the search shortcut of the machine in the first frame", () => {
		expect(firstPaint("MacIntel", {}).hint).toBe("⌘K");
		expect(firstPaint("Win32", {}).hint).toBe("Ctrl K");
	});
});
