// One list for the gallery: numbered demos (the API catalog) and full pages (templates).
// A demo is a component rendered by `/gallery/stage/<id>/`; a page is an existing route under
// `/templates/` (or the landing embed) shown at its real size in an iframe.
import catalog from "../../public/api/v1/catalog.json";

export type GalleryKind = "demo" | "page";

export interface GalleryItem {
	/** Demo: `001`. Page: `page-admin-dashboard`. Unique across both and used in `/gallery/<id>/`. */
	id: string;
	kind: GalleryKind;
	/** Demo: the docs group (`inputs`). Page: always `pages`. */
	group: string;
	/** Demo: the docs page (`button`). Page: the family (`Admin app`). */
	page: string;
	title: string;
	summary: string;
	tags: string[];
	components: string[];
	/** Demo: `<group>/<page>/<Variant>` under src/demos. Page: undefined. */
	path?: string;
	/** Page: same-site route shown in the iframe. */
	route?: string;
	/** Same-site docs link (demo section, or the page route). */
	docs: string;
	/** Work-in-progress page examples. */
	beta: boolean;
	/** Motion demos expose a replay button in the viewer. */
	motion: boolean;
	/** Page needs a login (admin app): the stage keeps the demo session. */
	auth?: boolean;
}

interface PageSpec {
	slug: string;
	family: string;
	title: string;
	summary: string;
	route: string;
	tags: string[];
	components: string[];
	beta?: boolean;
	auth?: boolean;
}

/** Torra, a coffee roaster's back office: the app shows these screens, the admin the same ones behind a sign-in. */
const TORRA: Omit<PageSpec, "family" | "route">[] = [
	{
		slug: "dashboard",
		title: "Roastery today",
		summary: "What to roast, ship and chase today, then the month in one figure and one chart.",
		tags: ["dashboard", "tasks", "charts"],
		components: ["AppShellLayout", "PageShell", "Card", "LineChart"],
	},
	{
		slug: "users",
		title: "Cafes",
		summary: "Customers with eight weeks of order rhythm drawn on each row.",
		tags: ["list", "crud", "customers"],
		components: ["AppList", "FilterGroup", "Avatar", "StatusChip"],
	},
	{
		slug: "users-new",
		title: "Add a cafe",
		summary: "A standing order with a delivery label that fills in as you type.",
		tags: ["form", "preview"],
		components: ["AppForm", "FormSection", "TextField", "Select", "NumberField", "ChipGroup"],
	},
	{
		slug: "products",
		title: "Coffees",
		summary: "A shelf of drawn bags with origin, roast level, stock and price.",
		tags: ["catalog", "list", "stock"],
		components: ["AppList", "FilterGroup", "Progress", "Button"],
	},
	{
		slug: "reports",
		title: "Roastery reports",
		summary: "Which coffees grow and which cafes slow down, in sentences beside the charts.",
		tags: ["charts", "reports"],
		components: ["PageShell", "ChipGroup", "Card", "BarChart"],
	},
	{
		slug: "activity",
		title: "Roastery activity",
		summary: "The week on a timeline, grouped by day.",
		tags: ["timeline", "feed"],
		components: ["PageShell", "ChipGroup", "Timeline", "Avatar"],
	},
	{
		slug: "settings",
		title: "Roastery settings",
		summary: "Drum, roast days, courier and team; each choice says what it changes.",
		tags: ["settings", "form"],
		components: ["AppSettings", "FormSection", "NumberField", "Switch", "Select"],
	},
	{
		slug: "billing",
		title: "Money in",
		summary: "What cafes owe, by age, with reminders for late invoices.",
		tags: ["billing", "invoices"],
		components: ["PageShell", "Avatar", "StatusChip", "Button"],
	},
	{
		slug: "profile",
		title: "Roaster profile",
		summary: "Your details and the three moments the roastery may write to you.",
		tags: ["profile", "form"],
		components: ["AppForm", "FormSection", "TextField", "Switch", "Avatar"],
	},
];
const torra = (p: (typeof TORRA)[number]) => `${p.slug.replace("-", "/")}/`;

const PAGE_SPECS: PageSpec[] = [
	// Products of their own
	{
		slug: "stride",
		family: "Products",
		title: "Running coach",
		summary:
			"Stride: today's route and pace zones with a live timer, the week as bars and the plan to race day.",
		route: "/templates/stride/",
		tags: ["app", "mobile", "health", "timer"],
		components: ["Button", "IconButton", "ThemeToggle", "Toaster"],
	},
	{
		slug: "relay",
		family: "Products",
		title: "Support inbox",
		summary:
			"Relay: the queue by waiting time, a thread with internal notes and the customer's order beside it.",
		route: "/templates/relay/",
		tags: ["app", "inbox", "chat", "support"],
		components: [
			"MasterDetail",
			"MessageBubble",
			"MessageComposer",
			"DropdownMenu",
			"SegmentedControl",
		],
	},
	{
		slug: "mesa",
		family: "Products",
		title: "Restaurant floor",
		summary: "Mesa: a drawn table plan by state, tonight's arrivals, seating and walk-ins.",
		route: "/templates/mesa/",
		tags: ["app", "restaurant", "floor-plan", "booking"],
		components: ["SegmentedControl", "NumberField", "Button", "EmptyState", "Toaster"],
	},
	...TORRA.map((p) => ({
		...p,
		slug: `app-${p.slug}`,
		family: "App pages",
		route: `/templates/app/${torra(p)}`,
		tags: ["app", ...p.tags],
	})),
	...TORRA.filter((p) => p.slug !== "products").map((p) => ({
		...p,
		slug: `admin-${p.slug}`,
		family: "Admin app",
		title: `Admin: ${p.title}`,
		route: `/templates/admin/${torra(p)}`,
		tags: ["admin", ...p.tags],
		auth: true,
	})),
	// Auth
	{
		slug: "auth-sign-in",
		family: "Auth",
		title: "Sign in",
		summary: "Tide, a bank: passkey or emailed code, password second, beside this month's money.",
		route: "/templates/auth/sign-in/",
		tags: ["auth", "sign-in", "passkey"],
		components: ["AuthLayout", "AuthCard", "PinInput", "SegmentedBar"],
	},
	{
		slug: "auth-sign-up",
		family: "Auth",
		title: "Sign up",
		summary: "Folio, one-page sites: your public page drawn live as you type.",
		route: "/templates/auth/sign-up/",
		tags: ["auth", "sign-up", "preview"],
		components: ["AuthLayout", "ChipGroup", "SwatchGroup", "PasswordStrength"],
	},
	{
		slug: "auth-forgot-password",
		family: "Auth",
		title: "Forgot password",
		summary: "Three-step reset with password rules that answer as you type.",
		route: "/templates/auth/forgot-password/",
		tags: ["auth", "recovery", "steps"],
		components: ["AuthLayout", "Stepper", "PinInput", "PasswordStrength"],
	},
	{
		slug: "auth-waitlist-map",
		family: "Auth",
		title: "Waitlist with map",
		summary: "Rove, shared e-bikes: pick a neighbourhood, see it light up, get your place in line.",
		route: "/templates/auth/sign-in-map/",
		tags: ["auth", "waitlist", "map"],
		components: ["AuthLayout", "RadioGroup", "CopyButton"],
	},
	// Error and status
	{
		slug: "error-404",
		family: "Error and status",
		title: "404 not found",
		summary: "Full-page state for a missing page.",
		route: "/templates/error/404/",
		tags: ["error", "404"],
		components: ["ErrorPage"],
	},
	{
		slug: "error-500",
		family: "Error and status",
		title: "500 server error",
		summary: "Full-page state for an internal server error.",
		route: "/templates/error/500/",
		tags: ["error", "500"],
		components: ["ErrorPage"],
	},
	{
		slug: "error-maintenance",
		family: "Error and status",
		title: "Maintenance",
		summary: "Planned downtime with a live countdown.",
		route: "/templates/error/maintenance/",
		tags: ["error", "maintenance", "countdown"],
		components: ["ErrorPage"],
	},
	// Docs and landing betas
	{
		slug: "docs-api",
		family: "Documentation",
		title: "API docs",
		summary: "Endpoint reference with sidebar, table of contents, code tabs and steps.",
		route: "/templates/docs/",
		tags: ["docs", "api", "reference"],
		components: ["DocsShell", "CodeTabs", "Steps"],
		beta: true,
	},
	{
		slug: "landing-mobile-app",
		family: "App",
		title: "Sales app",
		summary: "Six screen recipes in one shell: a rail on a desktop, a tab bar on a phone.",
		route: "/landing-embed/app/",
		tags: ["app", "dashboard", "list", "board", "settings", "mobile"],
		components: ["AppShellLayout", "Screen", "KpiCard", "Kanban", "SettingGroup"],
	},
];

export const PAGE_FAMILIES = [...new Set(PAGE_SPECS.map((p) => p.family))];

const demos: GalleryItem[] = catalog.elements.map((e) => ({
	id: e.id,
	kind: "demo",
	group: e.group,
	page: e.page,
	title: e.title,
	summary: e.summary,
	tags: e.tags,
	components: e.components,
	path: `${e.group}/${e.page}/${e.variant}`,
	docs: `${new URL(e.demo).pathname}/${new URL(e.demo).hash}`,
	beta: false,
	motion: e.group === "motion",
}));

const pages: GalleryItem[] = PAGE_SPECS.map((p) => ({
	id: `page-${p.slug}`,
	kind: "page",
	group: "pages",
	page: p.family,
	title: p.title,
	summary: p.summary,
	tags: [...p.tags, ...(p.beta ? ["beta"] : [])],
	components: p.components,
	route: p.route,
	docs: p.route,
	beta: p.beta ?? false,
	motion: false,
	auth: p.auth,
}));

/** The demos in catalog order, then the full pages, which `/templates/` shows on their own. */
export const ITEMS: GalleryItem[] = [...demos, ...pages];

export const itemById = (id: string): GalleryItem | undefined => ITEMS.find((i) => i.id === id);

/** Neighbours inside a list (the viewer pages through the filtered set, else the whole list). */
export function neighbours(ids: string[], id: string): { prev?: string; next?: string } {
	const i = ids.indexOf(id);
	if (i < 0) return {};
	return { prev: ids[i - 1], next: ids[i + 1] };
}
