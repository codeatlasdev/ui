// The words of each template's landing page (`/gallery/page-<slug>/`): the title someone searches for, what the screen
// is, and how to put real data in it.

import { TORRA_PAGES } from "./template-pages-torra.ts";

export interface TemplatePage {
	/** Title and h1. */
	title: string;
	/** First paragraph and search description. */
	intro: string;
	/** Two or three sentences: from sample data to yours. */
	data: string;
}

const AUTH_NOTE = "Nothing is sent anywhere yet.";

const PRODUCT_PAGES: Record<string, TemplatePage> = {
	stride: {
		title: "Svelte fitness app template",
		intro:
			"A fitness app for the phone: a running coach with today's route, a live timer, the week as bars and the plan to race day.",
		data: "The runs and the plan are in `templates/stride/data.ts`. Load your own in a load function and feed the timer from the device's location.",
	},
	relay: {
		title: "Svelte chat and support inbox template",
		intro:
			"A support inbox: the queue ordered by waiting time, the chat thread with private notes and the customer's order beside it.",
		data: "Conversations come from `templates/relay/conversations.ts` through `store.svelte.ts`. Fill that store from your API and send replies from its `reply` method.",
	},
	mesa: {
		title: "Svelte restaurant floor plan template",
		intro:
			"A restaurant floor: a drawn table plan coloured by state, tonight's arrivals, one-tap seating and the best table for a walk-in.",
		data: "Tables and bookings are in `templates/mesa/data.ts`. Load tonight's bookings from your system and save each seating through your API.",
	},
	"auth-sign-in": {
		title: "SvelteKit login page template",
		intro:
			"A sign-in page with passkey or emailed code first and password second, beside a glance at the account. Shown as Tide, a sample bank.",
		data: `${AUTH_NOTE} Call your auth library where the email, code and password steps submit, and move on only when the server accepts them.`,
	},
	"auth-sign-up": {
		title: "SvelteKit sign-up page template",
		intro:
			"A registration page where the new public page is drawn live as you type, with password strength and choices for the look.",
		data: `${AUTH_NOTE} Post the form to a SvelteKit form action, create the account there and check on the server that the address is free.`,
	},
	"auth-forgot-password": {
		title: "SvelteKit forgot password page template",
		intro:
			"A password reset in three steps: email, one-time code, new password, with rules that answer as you type.",
		data: `${AUTH_NOTE} Send the code from a form action, check it on the server and only then accept the new password.`,
	},
	"auth-waitlist-map": {
		title: "SvelteKit waitlist page with a map",
		intro:
			"A waitlist sign-up where you pick a neighbourhood, see it light up on the map and get your place in line.",
		data: "Neighbourhoods are in `templates/auth/rove/data.ts`. Save each sign-up through a form action and return the real place in line.",
	},
	"admin-sign-in": {
		title: "SvelteKit admin login page template",
		intro:
			"The sign-in of an admin area, with the day's work on the door and one button for a demo account.",
		data: "The demo guard in `templates/_shared/auth.ts` keeps a fake session in the browser. Replace it with your server session and protect the routes in a layout load function.",
	},
	"error-404": {
		title: "SvelteKit 404 page template",
		intro: "A page not found screen with a clear way back, for the address that leads nowhere.",
		data: "Render it from `+error.svelte` when `page.status` is 404.",
	},
	"error-500": {
		title: "SvelteKit 500 error page template",
		intro: "A server error screen that says what happened and offers to try again.",
		data: "Render it from `+error.svelte` for status 500. Its button reloads the page.",
	},
	"error-maintenance": {
		title: "SvelteKit maintenance page template",
		intro: "A maintenance page that says what is down and until when, with a live countdown.",
		data: "Set the end time from your deploy settings and serve the page with status 503.",
	},
	"docs-api": {
		title: "Svelte API documentation template",
		intro: "An API reference layout with a sidebar, a table of contents, code tabs and a callout.",
		data: "The sections are written in the component. Generate them from your API description, or move each page to Markdown.",
	},
};

/** By gallery slug: `auth-sign-in`, `app-users`, `admin-users`. */
export function templatePage(slug: string): TemplatePage {
	const own = PRODUCT_PAGES[slug];
	if (own) return own;
	const [area, ...rest] = slug.split("-");
	const page = TORRA_PAGES[rest.join("-")];
	if (!page) throw new Error(`No landing page words for template ${slug}`);
	if (area === "app") return page;
	return {
		title: `${page.title}, behind a sign-in`,
		intro: `${page.intro} Behind a demo sign-in.`,
		data: page.data,
	};
}
