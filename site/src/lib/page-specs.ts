// The full pages of the gallery: every template route, with its name and the parts it shows.
import { TORRA_SPECS } from "./page-specs-torra.ts";

export interface PageSpec {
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

export const PAGE_SPECS: PageSpec[] = [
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
	...TORRA_SPECS,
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
	// Docs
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
];
