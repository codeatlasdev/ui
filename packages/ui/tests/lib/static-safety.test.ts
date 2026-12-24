import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { carousel } from "../../src/lib/static/carousel.ts";
import { formHoneypot } from "../../src/lib/static/form-honeypot.ts";
import * as S from "../../src/lib/static/index.ts";
import * as sections from "../../src/lib/static/sections.ts";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const HOSTILE = [
	"javascript:alert(1)",
	"JavaScript:alert(1)",
	"\u0001javascript:alert(1)",
	"java\tscript:alert(1)",
	"java\nscript:alert(1)",
	"data:text/html,<script>alert(1)</script>",
	"vbscript:msgbox(1)",
];
const HONEST = ["/a", "#a", "?q=1", "tel:+55", "mailto:a@b.test", "whatsapp://send", "myapp://x"];

const parse = (html: string) => {
	const root = document.createElement("div");
	root.innerHTML = html;
	return root;
};

/** Every static builder with one URL in every place that takes a link or a form action. */
const linked = (href: string): Record<string, string> => ({
	cardGrid: S.cardGrid({ items: [{ title: "t", href }] }),
	teamGrid: S.teamGrid({ members: [{ name: "n", links: [{ label: "l", href }] }] }),
	logoGrid: S.logoGrid({ items: [{ name: "n", logo: { src: "/a.png" }, href }] }),
	contactCards: S.contactCards({ items: [{ title: "t", mapHref: href }] }),
	siteFooter: S.siteFooter({
		brand: { name: "n", href },
		columns: [{ title: "c", links: [{ label: "l", href }] }],
		socials: [{ label: "s", href }],
	}),
	siteHeader: S.siteHeader({
		brand: { name: "n", href },
		nav: [
			{ label: "l", href },
			{ label: "g", items: [{ label: "i", href }] },
		],
		actions: [{ label: "a", href }],
		languages: [{ label: "pt", lang: "pt", href }],
	}),
	hero: S.hero({ title: "t", actions: [{ label: "a", href }] }),
	staticForm: S.staticForm({ action: href, fields: [], submit: "s" }),
	breadcrumbs: sections.breadcrumbs({ items: [{ label: "a", href }, { label: "b" }] }),
	floatingLink: sections.floatingLink({ label: "l", href }),
});

const urls = (html: string) =>
	[...parse(html).querySelectorAll("a, form")].map(
		(el) => el.getAttribute("href") ?? el.getAttribute("action") ?? ""
	);

describe("static blocks: URLs from data", () => {
	it("never writes one that runs script", () => {
		for (const url of HOSTILE)
			for (const [name, html] of Object.entries(linked(url))) {
				const bad = urls(html).filter(
					(u) =>
						/^(javascript|vbscript):/.test(new URL(u, "https://a.test/").protocol) ||
						/^data:text\/html/i.test(u)
				);
				expect([name, bad]).toEqual([name, []]);
			}
	});

	it("writes honest ones untouched", () => {
		for (const url of HONEST)
			for (const [name, html] of Object.entries(linked(url)))
				expect([name, urls(html).includes(url)]).toEqual([name, true]);
	});
});

describe("static blocks: no option reaches the markup unescaped", () => {
	const X = `"><img src=x onerror=alert(1)>`;
	const link = {
		label: X,
		href: X,
		external: true,
		current: true,
		variant: X as never,
		hreflang: X,
		lang: X,
	};
	const image = { src: X, alt: X, width: X as never, height: X as never, srcset: X, sizes: X };
	const c = { class: X, locale: X };
	// Every `<img` a builder writes on purpose has `ca-mk-…` as its class; an injected one has none.
	const builders: Record<string, () => string> = {
		cardGrid: () =>
			S.cardGrid({
				...c,
				items: [{ title: X, text: X, href: X, external: true, image, meta: X }],
				columns: X as never,
				headingLevel: X as never,
			}),
		teamGrid: () =>
			S.teamGrid({
				...c,
				id: X,
				variant: X as never,
				headingLevel: X as never,
				members: [{ name: X, role: X, city: X, photo: image, links: [link], detail: X }],
			}),
		logoGrid: () => S.logoGrid({ ...c, items: [{ name: X, logo: image, href: X, text: X }] }),
		gallery: () => S.gallery({ ...c, columns: X as never, images: [{ ...image, caption: X }] }),
		contactCards: () =>
			S.contactCards({
				...c,
				headingLevel: X as never,
				items: [
					{
						title: X,
						address: [X],
						phone: X,
						email: X,
						mapHref: X,
						mapLabel: X,
						hours: X,
						image,
					},
				],
			}),
		faq: () => S.faq({ ...c, exclusive: X, items: [{ question: X, answer: X, open: true }] }),
		siteFooter: () =>
			S.siteFooter({
				...c,
				headingLevel: X as never,
				brand: { name: X, href: X, text: X, logo: image },
				columns: [{ title: X, links: [link] }],
				socials: [link],
				legal: X,
			}),
		videoFacade: () =>
			S.videoFacade({ ...c, provider: "youtube", id: "abc", title: X, poster: image }),
		siteHeader: () =>
			S.siteHeader({
				...c,
				id: X,
				label: X,
				overlay: true,
				menu: X as never,
				brand: { name: X, href: X, logo: image },
				nav: [link, { label: X, items: [{ ...link, description: X }] }],
				actions: [link],
				languages: [{ label: X, href: X, lang: X, current: true }],
			}),
		hero: () =>
			S.hero({
				...c,
				title: X,
				tag: X,
				kicker: X,
				text: X,
				variant: X as never,
				image,
				actions: [link],
				highlights: [{ label: X, value: X }],
				headingLevel: X as never,
			}),
		formField: () =>
			["text", "textarea", "select", X]
				.map((kind) =>
					S.formField({
						...c,
						name: X,
						label: X,
						kind: kind as never,
						optional: true,
						description: X,
						value: X,
						placeholder: X,
						options: [{ value: X, label: X }],
						attrs: { [X]: true, pattern: X },
					})
				)
				.join(""),
		formCheckbox: () => S.formCheckbox({ name: X, label: X, value: X, required: true }),
		staticForm: () =>
			S.staticForm({
				action: X,
				method: X as never,
				label: X,
				class: X,
				submit: X,
				fields: [],
			}),
		formHoneypot: () => formHoneypot(X, X),
		breadcrumbs: () =>
			sections.breadcrumbs({ ...c, label: X, tone: X as never, items: [{ label: X, href: X }] }),
		timeline: () =>
			sections.timeline({
				...c,
				headingLevel: X as never,
				items: [{ label: X, title: X, text: X }],
			}),
		facts: () => sections.facts({ ...c, tone: X as never, items: [{ value: X, label: X }] }),
		section: () =>
			sections.section({
				...c,
				id: X,
				title: X,
				intro: X,
				outro: X,
				body: X,
				tone: X as never,
				headingLevel: X as never,
			}),
		floatingLink: () => sections.floatingLink({ ...c, href: X, label: X, external: true, icon: X }),
		carousel: () =>
			carousel({
				class: X,
				label: X,
				variant: X as never,
				interval: X as never,
				pause: X,
				play: X,
				slideOf: X,
				slides: [{ id: "a", label: X, body: X }],
			}),
	};

	for (const [name, build] of Object.entries(builders))
		it(name, () => {
			const root = parse(build());
			expect(root.querySelectorAll('img:not([class^="ca-mk-"]), [onerror]').length).toBe(0);
		});
});
