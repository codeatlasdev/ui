// Every component that writes a URL from data into a link or a frame (`Button`, `IconButton` and the app shell's
// navigation take the developer's own links and are not here): a URL that runs script is never written,
// an honest one is written untouched.
import { describe, expect, it } from "bun:test";
import { type Component, createRawSnippet } from "svelte";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import { click, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ProductCard from "../commerce/ProductCard.svelte";
import AccountMenu from "../components/AccountMenu/AccountMenu.svelte";
import Breadcrumb from "../components/Breadcrumb/Breadcrumb.svelte";
import Card from "../components/Card/Card.svelte";
import ConversationItem from "../components/ConversationItem/ConversationItem.svelte";
import DataTable from "../components/DataTable/DataTable.svelte";
import DocsSearchSuggestions from "../components/Docs/DocsSearchSuggestions.svelte";
import LinkCard from "../components/Docs/LinkCard.svelte";
import DropdownMenuItem from "../components/DropdownMenu/DropdownMenuItem.svelte";
import ExternalLink from "../components/ExternalLink/ExternalLink.svelte";
import Kanban from "../components/Kanban/Kanban.svelte";
import KpiCard from "../components/KpiCard/KpiCard.svelte";
import Lightbox from "../components/Lightbox/Lightbox.svelte";
import ListItem from "../components/ListItem/ListItem.svelte";
import MediaGrid from "../components/MediaGrid/MediaGrid.svelte";
import NotificationBell from "../components/NotificationBell/NotificationBell.svelte";
import NotificationCenter from "../components/NotificationCenter/NotificationCenter.svelte";
import OnboardingChecklist from "../components/OnboardingChecklist/OnboardingChecklist.svelte";
import PreviewStage from "../components/PreviewStage/PreviewStage.svelte";
import SettingItem from "../components/SettingItem/SettingItem.svelte";
import SummaryLine from "../components/SummaryLine/SummaryLine.svelte";
import UserCell from "../components/Table/UserCell.svelte";
import WorkspaceFrame from "../components/WorkspaceFrame/WorkspaceFrame.svelte";

stubPopoverApi();

const HOSTILE = [
	"javascript:alert(1)",
	"JavaScript:alert(1)",
	" javascript:alert(1)",
	"\u0001javascript:alert(1)",
	"java\tscript:alert(1)",
	"java\nscript:alert(1)",
	"java\rscript:alert(1)",
	"data:text/html,<script>alert(1)</script>",
	"DATA:TEXT/HTML;base64,PHNjcmlwdD4=",
	"vbscript:msgbox(1)",
];
const HONEST = [
	"/orders/1",
	"orders/1?tab=a:b",
	"#section",
	"?page=2",
	"https://example.test/a",
	"tel:+5511999999999",
	"sms:+5511999999999",
	"mailto:ana@example.test",
	"blob:https://example.test/1b2c",
	"whatsapp://send?text=hi",
	"myapp://order/1",
	"data:text/csv,a%2Cb",
];

const text = createRawSnippet(() => ({ render: () => "<span>x</span>" }));

/** As a browser reads it (`new URL` drops leading controls and the tabs and newlines inside). */
const runs = (url: string) =>
	["javascript:", "vbscript:"].includes(new URL(url, "https://app.test/").protocol) ||
	/^\s*data:text\/html/i.test(url);

type Case = [name: string, component: unknown, props: (url: string) => object, open?: string];

const CASES: Case[] = [
	["ExternalLink", ExternalLink, (href) => ({ href, children: text })],
	["Card", Card, (href) => ({ href, title: "Docs" })],
	["LinkCard", LinkCard, (href) => ({ href, title: "Docs" })],
	["ListItem", ListItem, (href) => ({ href, title: "Row" })],
	["SettingItem", SettingItem, (href) => ({ href, label: "Profile" })],
	["UserCell", UserCell, (href) => ({ href, name: "Ana" })],
	["ConversationItem", ConversationItem, (href) => ({ href, title: "Ana" })],
	["ProductCard", ProductCard, (href) => ({ href, title: "Table", price: 10 })],
	["Breadcrumb", Breadcrumb, (href) => ({ items: [{ label: "A", href }, { label: "B" }] })],
	["SummaryLine", SummaryLine, (href) => ({ parts: [{ text: "3 late", href }] })],
	["KpiCard > Stat", KpiCard, (href) => ({ href, label: "Sales", value: 1 })],
	[
		"Kanban",
		Kanban,
		(href) => ({
			columns: [{ id: "a", label: "A", items: [{ id: "1" }] }],
			getId: (c: { id: string }) => c.id,
			cardName: () => "Card",
			cardHref: () => href,
			card: text,
		}),
	],
	[
		"NotificationBell",
		NotificationBell,
		(href) => ({ open: true, notifications: [{ id: "1", title: "New", href }] }),
	],
	[
		"NotificationCenter",
		NotificationCenter,
		(href) => ({ open: true, notifications: [{ id: "1", title: "New", href }] }),
	],
	[
		"OnboardingChecklist",
		OnboardingChecklist,
		(href) => ({ steps: [{ id: "1", title: "Profile", href }] }),
	],
	[
		"WorkspaceFrame",
		WorkspaceFrame,
		(href) => ({ statusChips: [{ label: "Live", href }], children: text }),
	],
	[
		"AccountMenu",
		AccountMenu,
		(href) => ({ name: "Ana", layout: "sheet", items: [{ label: "Billing", href }] }),
		".ca-account-menu__trigger",
	],
	["DropdownMenuItem", DropdownMenuItem, (href) => ({ href, children: text })],
	[
		"DataTable",
		DataTable,
		(href) => ({
			columns: [{ accessorKey: "name", header: "Name" }],
			data: [{ name: "Ana" }],
			rowHref: () => href,
		}),
	],
	["Lightbox", Lightbox, (url) => ({ open: true, items: [{ src: "/a.png", download: url }] })],
	[
		"MediaGrid",
		MediaGrid,
		(url) => ({ items: [{ type: "document", src: "/a.pdf", download: url, title: "A" }] }),
	],
	["PreviewStage", PreviewStage, (src) => ({ label: "Demo", src })],
];

const written = () =>
	[...document.body.querySelectorAll("a[href], iframe[src]")].map(
		(el) => el.getAttribute("href") ?? el.getAttribute("src") ?? ""
	);

describe("URLs from data", () => {
	for (const [name, component, props, open] of CASES) {
		const mountWith = async (url: string) => {
			const r = render(component as Component<Record<string, unknown>>, props(url) as never);
			if (open) {
				await click(r.container.querySelector(open) as HTMLElement);
				await until(
					() => written().length > 0 || !!document.body.querySelector("[role=dialog] li")
				);
			}
			return r;
		};

		it(`${name}: writes an honest URL untouched`, async () => {
			for (const url of HONEST) {
				const r = await mountWith(url);
				expect(written()).toContain(url);
				r.unmount();
				document.body.replaceChildren();
			}
		});

		it(`${name}: never writes a URL that runs script`, async () => {
			for (const url of HOSTILE) {
				const r = await mountWith(url);
				expect(written().filter(runs)).toEqual([]);
				r.unmount();
				document.body.replaceChildren();
			}
		});
	}

	it("a click never hands the app's router a URL that runs script", async () => {
		for (const [url, picked] of [
			["javascript:alert(1)", []],
			["/docs", ["/docs"]],
		] as const) {
			const got: string[] = [];
			const { container, unmount } = render(DocsSearchSuggestions, {
				suggestions: [{ label: "Docs", href: url }],
				onpick: (to: string) => got.push(to),
			});
			await click(container.querySelector("a") as HTMLElement);
			expect(got).toEqual([...picked]);
			unmount();
		}
	});
});
