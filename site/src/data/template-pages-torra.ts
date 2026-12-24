// The back office: which file is each screen, and the words of its landing page.
import type { TemplatePage } from "./template-pages.ts";

/** Torra's back office picks its screen in one component; a reader's router does that job. */
export const TORRA_PICKER = "templates/_shared/BackOffice.svelte";

const TORRA_SCREENS: Record<string, string> = {
	dashboard: "_shared/DashboardScreen",
	users: "_shared/UsersScreen",
	"users/new": "_shared/NewUserScreen",
	products: "app/Products",
	reports: "_shared/ReportsScreen",
	activity: "_shared/ActivityScreen",
	settings: "_shared/SettingsScreen",
	billing: "_shared/BillingScreen",
	profile: "_shared/ProfileScreen",
};

/** The screen file of a back-office route, which its page reaches only through the picker. */
export function torraScreen(route: string): string | undefined {
	const screen = TORRA_SCREENS[route.match(/^\/templates\/(?:app|admin)\/(.+)\/$/)?.[1] ?? ""];
	return screen && `templates/${screen}.svelte`;
}

const SAMPLE = "The sample records live in `templates/torra/data/`.";

export const TORRA_PAGES: Record<string, TemplatePage> = {
	dashboard: {
		title: "Svelte dashboard template",
		intro:
			"A dashboard for a small business, here a coffee roaster: what needs a person today, the day's plan and the month in one chart.",
		data: `${SAMPLE} Load your orders and totals in a \`+page.server.ts\` load function and pass them to the cards as props.`,
	},
	users: {
		title: "Svelte customer list page template",
		intro:
			"A customer list with filters, row actions and eight weeks of order history drawn on each row.",
		data: `${SAMPLE} Return your customers from a load function and give that array to the list; filtering then works on your records.`,
	},
	"users-new": {
		title: "SvelteKit add customer form template",
		intro: "A form to add a customer, with a delivery label that fills in while you type.",
		data: "The form keeps its values in component state. Send them to a SvelteKit form action, check them on the server and save them there.",
	},
	products: {
		title: "Svelte product catalog page template",
		intro:
			"A product grid with filters, stock bars and prices, shown here as a shelf of coffee bags.",
		data: `${SAMPLE} Replace the coffee array with your products and draw your own pictures in place of the bags.`,
	},
	reports: {
		title: "Svelte reports page with charts",
		intro:
			"A reports page that says in sentences what grows and what slows down, with bar charts beside each one.",
		data: `${SAMPLE} Compute the monthly totals on the server and pass them to the chart components.`,
	},
	activity: {
		title: "Svelte activity feed template",
		intro: "A week of events on a timeline, grouped by day, with a filter for the kind of event.",
		data: `${SAMPLE} Load your events newest first and keep the same shape: who, what, when and which kind.`,
	},
	settings: {
		title: "SvelteKit settings page template",
		intro: "A settings page in sections, where each choice says what it changes.",
		data: "The values start from sample data and live in component state. Load the saved values in a load function and save changes with a form action.",
	},
	billing: {
		title: "Svelte billing and invoices page template",
		intro:
			"What customers owe, grouped by how late it is, with a reminder button on late invoices.",
		data: `${SAMPLE} Load open invoices from your billing system and send the reminder from a form action.`,
	},
	profile: {
		title: "SvelteKit profile page template",
		intro: "A profile page with your details and the three moments the app may write to you.",
		data: "The page receives a `user` prop. Fill it from your session in a layout load function and save edits with a form action.",
	},
};
