import type { PageSpec } from "./page-specs.ts";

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
/** The signed-in dashboard is named apart from the open one: two cards with one name read as a mistake. */
const ADMIN: Partial<Record<string, { title: string; summary: string }>> = {
	dashboard: {
		title: "Admin: dashboard behind a sign-in",
		summary: "The signed-in roaster's day: what to roast, ship and chase, behind a demo guard.",
	},
};

/** The app's pages, the admin's behind a sign-in, and that sign-in. */
export const TORRA_SPECS: PageSpec[] = [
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
		...ADMIN[p.slug],
		route: `/templates/admin/${torra(p)}`,
		tags: ["admin", ...p.tags],
		auth: true,
	})),
	{
		slug: "admin-sign-in",
		family: "Admin app",
		title: "Admin: sign in",
		summary: "The roastery's door: today's drum, and one button for the demo account.",
		route: "/templates/admin/sign-in/",
		tags: ["admin", "auth", "sign-in"],
		components: ["AuthLayout", "PasswordField", "Button"],
	},
];
