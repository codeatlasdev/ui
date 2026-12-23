// The templates page: whole apps and single screens, each a live route of this site with its source beside it.
import { REPO_URL } from "../../../packages/ui/src/cli/agent-guide.ts";

const SRC = `${REPO_URL}/tree/main/site/src/templates`;

/** A starter is a whole app: open its first screen, or any of its pages. */
export const starters = [
	{
		id: "app",
		title: "App starter",
		lead: "A product app with a navigation rail on desktop and a bottom tab bar with large titles on a phone. No sign-in, so you land straight in it.",
		open: "/templates/app/dashboard/",
		source: `${SRC}/app`,
		uses: [
			"AppShellLayout",
			"PageShell",
			"AppList",
			"AppForm",
			"AppSettings",
			"KpiGrid",
			"LineChart",
		],
		pages: [
			{
				title: "Dashboard",
				href: "/templates/app/dashboard/",
				what: "KPIs, revenue, traffic, recent signups",
			},
			{
				title: "Users",
				href: "/templates/app/users/",
				what: "Search, filters, selection, row actions",
			},
			{ title: "New user", href: "/templates/app/users/new/", what: "Create form in sections" },
			{
				title: "Products",
				href: "/templates/app/products/",
				what: "Catalog with filters and pages",
			},
			{
				title: "Reports",
				href: "/templates/app/reports/",
				what: "Revenue, profit and conversion charts",
			},
			{
				title: "Activity",
				href: "/templates/app/activity/",
				what: "Event timeline and sign-in audit",
			},
			{
				title: "Settings",
				href: "/templates/app/settings/",
				what: "General, notifications, members, security",
			},
			{
				title: "Billing",
				href: "/templates/app/billing/",
				what: "Plan, usage, pricing and invoices",
			},
			{ title: "Profile", href: "/templates/app/profile/", what: "Profile and preferences" },
		],
	},
	{
		id: "admin",
		title: "Admin with sign-in",
		lead: "The same screens behind a demo sign-in guard, for back offices. The sign-in page shows the public demo account.",
		open: "/templates/admin/sign-in/",
		source: `${SRC}/admin`,
		uses: ["AuthLayout", "AppShellLayout", "the same pages"],
		pages: [
			{
				title: "Sign in",
				href: "/templates/admin/sign-in/",
				what: "Entry point with the demo account",
			},
			{ title: "Dashboard", href: "/templates/admin/dashboard/", what: "After sign-in" },
			{ title: "Users", href: "/templates/admin/users/", what: "Guarded list" },
		],
	},
];

/** Single screens: a flow or a state, not an app. */
export const screens = [
	{
		title: "Sign-in and sign-up",
		lead: "Split-screen authentication on AuthLayout.",
		pages: [
			{ title: "Sign in", href: "/templates/auth/sign-in/" },
			{ title: "Sign up", href: "/templates/auth/sign-up/" },
			{ title: "Forgot password", href: "/templates/auth/forgot-password/" },
			{ title: "Waitlist with a map", href: "/templates/auth/sign-in-map/" },
		],
	},
	{
		title: "Errors and downtime",
		lead: "Full-page states for a missing page, a failure and planned maintenance.",
		pages: [
			{ title: "404 not found", href: "/templates/error/404/" },
			{ title: "500 server error", href: "/templates/error/500/" },
			{ title: "Maintenance", href: "/templates/error/maintenance/" },
		],
	},
	{
		title: "Documentation site",
		lead: "An API reference on the docs kit: sidebar, contents, code tabs and steps.",
		pages: [{ title: "API docs", href: "/templates/docs/" }],
	},
];
