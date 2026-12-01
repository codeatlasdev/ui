import components from "virtual:ca-manifest";
import { Home } from "@lucide/svelte";
import type { Component } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { brand } from "../../../tests/brand-fixture.js";
import { createConsent } from "../analytics/consent.js";
import { defineRoutes } from "../utils/routes.js";
import RestContract from "./RestContract.test.svelte";

/**
 * #1066, the contract: a component whose root is a single element takes the element's attributes in `Props`,
 * keeps the rest (`...rest`) and spreads it on that element, so `<Badge data-testid="x" aria-describedby="y">`
 * reaches the DOM. The list comes from the manifest (`virtual:ca-manifest`, vite.config.ts), so a component
 * added to an entry is rendered here with no edit; it fails until it forwards, or until it is added below to
 * `NO_REST` with the reason it has no element of its own to forward to.
 */

/** Components with no single root element to forward to, each with the reason. */
const NO_REST: Record<string, string> = {
	CollectionGroup:
		"renders the caller's cards and one optional line into the parent grid: no element of its own",
	AccountMenu: "a trigger snippet and a floating layer: no element of its own to forward to",
	AppMenu: "a trigger snippet and a floating layer: no element of its own to forward to",
	DisplayOptions: "a trigger snippet and a floating layer: no element of its own to forward to",
	DropdownMenu: "a trigger snippet and a floating layer: no element of its own to forward to",
	DropdownMenuSub: "a trigger snippet and a floating layer: no element of its own to forward to",
	EmojiButton: "a trigger snippet and a floating layer: no element of its own to forward to",
	ExportMenu: "a trigger snippet and a floating layer: no element of its own to forward to",
	HoverCard: "a trigger snippet and a floating layer: no element of its own to forward to",
	LocaleSwitcher: "a trigger snippet and a floating layer: no element of its own to forward to",
	MenubarMenu: "a trigger snippet and a floating layer: no element of its own to forward to",
	MenuHost: "a trigger snippet and a floating layer: no element of its own to forward to",
	NavItemMenu: "a trigger snippet and a floating layer: no element of its own to forward to",
	NotificationCenter: "a trigger snippet and a floating layer: no element of its own to forward to",
	Popover: "a trigger snippet and a floating layer: no element of its own to forward to",
	RailTooltip: "a trigger snippet and a floating layer: no element of its own to forward to",
	Tooltip: "a trigger snippet and a floating layer: no element of its own to forward to",
	Tour: "a trigger snippet and a floating layer: no element of its own to forward to",
	AppShellLayout:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	AuthLayout:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	BottomNav:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	ChatThreadList:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	DataTableColumnToggle:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	DataTableFacetedFilter:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	DocsHeader:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	DocsShell:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	EditableList:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	MediaGrid:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	NavigationMenuItem:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	NavReorder:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	NotificationBell:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	RailList:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	SortableList:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	TopNav:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	VideoCard:
		"several roots (an element plus a sibling dialog, layer or skip link): no single element represents it",
	I18nProvider: "a context provider: it renders its children and no element",
	OverlayHistory: "renders no element of its own (a history hook)",
	RouteAnnouncer: "renders no element of its own (a live region it owns and announces into)",
	Seo: "writes into `<svelte:head>`: no element in the page",
	Toaster: "a portal of toasts the stores drive: no root element",
	PolicyGate: "a gate that renders a dialog or its children: no root element of its own",
	RequirePermission: "renders its children or a denial: no root element of its own",
	RailMore:
		"a popover menu the AppShell rail drives through a fixed props contract (`RailMoreProps`)",
	NavMoreSheet:
		"its props contract (`NavMoreSheetProps`) is fixed by AppShellLayout's `moreSheet` slot, where `rest` is a prop",
};

/**
 * Props a component needs beyond what the test derives from its required props (see `propValue`): a value of a type
 * the test cannot invent, a state that makes the root appear (`open`), and the component that gives it context.
 */
interface Fixture {
	props?: Record<string, unknown>;
	/** Name of the manifest component that wraps it. */
	host?: string;
	hostProps?: Record<string, unknown>;
}
const noop = () => {};
const OPEN = { open: true };
const navItem = { id: "a", label: "Home", icon: Home, path: "/a" };
const navModule = { id: "m", label: "Home", icon: Home, basePath: "/a", items: [navItem] };
const party = { name: "Acme" };
const FIXTURES: Record<string, Fixture> = {
	// Context: a part that only renders inside its parent.
	AccordionItem: { host: "Accordion", props: { value: "a", title: "Item" } },
	CarouselItem: { host: "Carousel" },
	CodeTab: { host: "CodeTabs", props: { label: "Node" } },
	TabsList: { host: "Tabs", hostProps: { value: "a" } },
	TabsTrigger: { host: "Tabs", hostProps: { value: "a" }, props: { value: "a" } },
	TabsContent: { host: "Tabs", hostProps: { value: "a" }, props: { value: "a" } },
	ResizablePanel: { host: "ResizablePanels", props: { id: "a" } },
	ResizableHandle: { host: "ResizablePanels" },
	Background: { host: "Canvas" },
	Controls: { host: "Canvas" },
	Minimap: { host: "Canvas" },
	ShapeLayer: { host: "Canvas" },
	RemoteCursors: { host: "Canvas", props: { cursors: [] } },
	MapControls: { host: "MapStage" },
	MapDraw: { host: "MapStage" },
	// A root that shows only when open, or when there is something to show.
	AlertDialog: { props: { ...OPEN, onconfirm: noop } },
	Dialog: { props: OPEN },
	Drawer: { props: OPEN },
	Sheet: { props: OPEN },
	MobilePane: { props: OPEN },
	Lightbox: { props: { ...OPEN, src: "/x.png", alt: "x" } },
	DocsSearch: { props: { ...OPEN, index: [], onselect: noop } },
	FeedbackPanel: { props: { ...OPEN, transport: async () => {} } },
	ShortcutsDialog: { props: OPEN },
	WhatsNewModal: {
		props: { ...OPEN, releases: [{ version: "1.0.0", date: "2026-01-01", title: "First" }] },
	},
	StoryViewer: { props: { ...OPEN, items: [{ src: "/x.png", alt: "x" }] } },
	CommandPalette: { props: { ...OPEN, modules: [], onNavigate: noop } },
	Panel: {
		props: { modules: [navModule], activeModuleIndex: 0, pathname: "/a", show: true, panelW: 200 },
	},
	ConnectionStatus: { props: { status: "offline" } },
	AvatarGroup: { props: { items: [{ alt: "Ana" }] } },
	ActiveFilterChips: { props: { filters: [{ id: "a", label: "A", onremove: noop }] } },
	FormErrorSummary: { props: { errors: [{ for: "a", message: "Required" }] } },
	HelpOffer: { props: { signal: "rage-click" } },
	OnboardingChecklist: { props: { steps: [{ id: "a", title: "Step" }] } },
	PresenceList: { props: { people: [{ id: "a", name: "Ana", state: "online" }] } },
	PromptSuggestions: { props: { items: [{ label: "Hi", prompt: "Hi" }] } },
	ReactionBar: { props: { reactions: [{ emoji: "+1", count: 1 }] } },
	Sources: { props: { sources: [{ title: "Doc" }] } },
	TableOfContents: {
		props: {
			headings: [
				{ id: "a", text: "A", depth: 2 },
				{ id: "b", text: "B", depth: 2 },
			],
		},
	},
	Turnstile: { props: { siteKey: "k".repeat(8) } },
	UpdateNotice: { props: { release: { ready: true, reload: noop } } },
	// A required prop of a type the test cannot invent.
	Sparkline: { props: { data: [1, 2, 3] } },
	MaskedField: { props: { mask: (raw: string) => raw } },
	BrandMark: { props: { brand } },
	PrintMark: { props: { brand } },
	AppLinkHeader: { props: { app: party, product: party } },
	ConsentScreen: {
		props: { app: party, product: party, permissions: [], returnHost: "example.com" },
	},
	PanelNavItem: { props: { item: navItem, isActive: false, href: "/a" } },
	SectionGroup: { props: { section: { items: [navItem] }, pathname: "/a" } },
	ToolCallCard: { props: { part: { name: "tool", state: "done" } } },
	TitleRow: { props: { probe: { os: "macos" } } },
	HeatmapChart: {
		props: { variant: "calendar", data: [["2026-01-01", 1]], range: ["2026-01-01", "2026-03-01"] },
	},
	SceneHost: { props: { scene: () => new Promise(() => {}) } },
	ConsentBanner: { props: { consent: createConsent() } },
	RouteHeader: { props: { routes: defineRoutes({ "/": { title: "Home" } }) } },
};

/**
 * Components whose root needs a live object or a browser state a harness cannot build in one render. They are
 * checked from the manifest instead: the rest target it records (`rest`) disappears with the `...rest` spread.
 */
const STATIC_ONLY: Record<string, string> = {
	DataTableColumnHeader: "needs a column of a live TanStack table",
	DataTableColumnResize: "needs a column of a live TanStack table",
	DataTablePagination: "needs a live TanStack table",
	DirtyGuardDialog: "needs a guard from `createDirtyGuard`, which a component creates and owns",
	DndLayer: "needs the controller `useDnd()` of a mounted list",
	FlowEditor: "needs a live block registry and a canvas of nodes",
	PushPrompt: "needs a push flow bound to a service worker registration",
	StepWizard: "needs a live step form",
	InstallPrompt: "its root shows only in a browser that offers installation",
	InstalledWelcome: "its root shows only in an installed app",
	MapPick: "its root shows only while the pointer is over a feature of a live map",
	DropdownMenuSubTrigger: "renders only in the `trigger` snippet of an open DropdownMenuSub",
};

/** A value for a required prop from its written type: the first literal of a union, an empty array or object, a no-op. */
function propValue(type: string): unknown {
	const t = type.replace(/\s+/g, " ").trim();
	if (/\[\]$/.test(t)) return [];
	const first = t.split(" | ")[0];
	if (first === "string") return "Label";
	if (first === "number") return 1;
	if (first === "boolean") return false;
	const str = first.match(/^["'](.*)["']$/);
	if (str) return str[1];
	if (/^-?\d+$/.test(first)) return Number(first);
	if (/=>/.test(first)) return () => {};
	if (/\[\]$|^(readonly )?Array<|^Iterable</.test(first)) return [];
	if (/^(Record<|\{)/.test(first)) return {};
	return undefined;
}

const modules = import.meta.glob<{ default: Component }>("/src/lib/**/*.svelte");
const load = async (source: string) => (await modules[`/src/lib/${source}`]()).default;
const byName = new Map(components.map((c) => [c.name, c]));

const ATTRS = { "data-testid": "rc", "aria-describedby": "rc-desc" };

describe("rest props contract (#1066)", () => {
	it("every manifest component name is unique, every exception is a real component that takes no rest", () => {
		expect(byName.size, "duplicate component names in the manifest").toBe(components.length);
		for (const [name, reason] of Object.entries(NO_REST)) {
			const c = byName.get(name);
			expect(c, `NO_REST names ${name}, which is not in the manifest`).toBeDefined();
			expect(
				c?.rest,
				`${name} forwards its rest props now: drop it from NO_REST (${reason})`
			).toBeNull();
		}
		for (const name of Object.keys(STATIC_ONLY))
			expect(byName.has(name), `STATIC_ONLY names ${name}, which is not in the manifest`).toBe(
				true
			);
	});

	it.each(components.filter((c) => c.name in STATIC_ONLY))(
		"$name forwards attributes (read from the manifest)",
		({ name, rest }) => {
			expect(rest, `${name} does not spread its rest props on an element`).not.toBeNull();
		}
	);

	it.each(components.filter((c) => !(c.name in NO_REST) && !(c.name in STATIC_ONLY)))(
		"$name forwards attributes to its element",
		async ({ name, source, rest, required, snippets }) => {
			const fx = FIXTURES[name] ?? {};
			const derived = Object.fromEntries(
				required.map((p) => [p.name, propValue(p.type)]).filter(([, v]) => v !== undefined)
			);
			expect(
				rest,
				`${name} does not spread its rest props on an element: forward them, or list it in NO_REST`
			).not.toBeNull();
			const host = fx.host ? byName.get(fx.host) : undefined;
			await render(RestContract, {
				props: {
					Comp: await load(source),
					Host: host ? await load(host.source) : undefined,
					props: { ...derived, ...fx.props },
					hostProps: fx.hostProps,
					snippets,
					attrs: ATTRS,
				},
			});
			await expect
				.poll(() => document.querySelectorAll('[data-testid="rc"]').length, {
					message: `${name}: data-testid reached no element`,
				})
				.toBe(1);
			const el = document.querySelector('[data-testid="rc"]') as Element;
			expect(
				el.getAttribute("aria-describedby")?.split(" "),
				`${name}: aria-describedby`
			).toContain("rc-desc");
			// The manifest says where the rest goes: the element must be one of those tags (a dynamic tag is not checked).
			const tags = (rest ?? []).filter((t) => /^[a-z][a-z0-9]*$/.test(t));
			if (tags.length === rest?.length)
				expect(tags, `${name} rendered <${el.localName}>`).toContain(el.localName);
		}
	);
});
