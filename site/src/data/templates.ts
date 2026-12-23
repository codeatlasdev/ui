// The templates page: whole apps and single screens, each a live route of this site with its source beside it.
import { REPO_URL } from "../../../packages/ui/src/cli/agent-guide.ts";

const SRC = `${REPO_URL}/tree/main/site/src/templates`;

/** A starter is a whole app: open its first screen, or any of its pages. */
export const starters = [
	{
		id: "app",
		title: "Torra, a coffee roaster's back office",
		lead: "What needs roasting, shipping and a phone call today. A navigation rail on a desktop, a tab bar with large titles on a phone.",
		open: "/templates/app/dashboard/",
		source: `${SRC}/app`,
		uses: ["AppShellLayout", "PageShell", "AppList", "AppForm", "AppSettings", "LineChart"],
		pages: [
			{
				title: "Today",
				href: "/templates/app/dashboard/",
				what: "Three jobs, the roast curve, the month",
			},
			{ title: "Coffees", href: "/templates/app/products/", what: "Drawn bags, stock and price" },
			{ title: "Cafes", href: "/templates/app/users/", what: "Order rhythm, filters, row actions" },
			{ title: "Add a cafe", href: "/templates/app/users/new/", what: "A form with a live label" },
			{ title: "Reports", href: "/templates/app/reports/", what: "Sentences beside the charts" },
			{ title: "Activity", href: "/templates/app/activity/", what: "The week, day by day" },
			{
				title: "Settings",
				href: "/templates/app/settings/",
				what: "Drum, roast days, courier, team",
			},
			{ title: "Money in", href: "/templates/app/billing/", what: "What is owed, by age" },
			{ title: "Profile", href: "/templates/app/profile/", what: "Details and alerts" },
		],
	},
	{
		id: "admin",
		title: "The same office behind a sign-in",
		lead: "A demo guard in front of Torra's screens. The sign-in page shows the public demo account.",
		open: "/templates/admin/sign-in/",
		source: `${SRC}/admin`,
		uses: ["AuthLayout", "AppShellLayout", "the same pages"],
		pages: [
			{
				title: "Sign in",
				href: "/templates/admin/sign-in/",
				what: "One button uses the demo account",
			},
			{ title: "Today", href: "/templates/admin/dashboard/", what: "After the sign-in" },
			{ title: "Cafes", href: "/templates/admin/users/", what: "A guarded list" },
		],
	},
];

/** Single screens: a flow or a state, not an app. */
export const screens = [
	{
		title: "Products",
		lead: "Three apps from three different companies, each with its own theme file.",
		pages: [
			{ title: "Stride, a running coach", href: "/templates/stride/" },
			{ title: "Relay, a support inbox", href: "/templates/relay/" },
			{ title: "Mesa, a restaurant floor", href: "/templates/mesa/" },
		],
	},
	{
		title: "Sign-in and sign-up",
		lead: "A bank, a site builder and an e-bike waitlist: the same AuthLayout, four different first minutes.",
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
