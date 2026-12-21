import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const S = {
	...(await import("../../src/lib/static/index.js")),
	...(await import("../../src/lib/static/carousel.js")),
	...(await import("../../src/lib/static/sections.js")),
};

const mount = (html: string) => {
	document.body.innerHTML = html;
	return document.body;
};
const img = { src: "/a.jpg", width: 800, height: 600 };

describe("static blocks write HTML and nothing else (#753)", () => {
	const all = () => [
		S.hero({ title: "T", image: img, actions: [{ label: "Go", href: "/go" }] }),
		S.cardGrid({ items: [{ title: "A", href: "/a", image: img }] }),
		S.teamGrid({ members: [{ name: "Ana", photo: img }] }),
		S.logoGrid({ items: [{ name: "Acme", logo: img, href: "https://acme.test" }] }),
		S.gallery({ images: [{ ...img, alt: "x", caption: "c" }] }),
		S.contactCards({ items: [{ title: "HQ", phone: "+55 11 5555-0000" }] }),
		S.faq({ items: [{ question: "Q", answer: "A" }] }),
		S.siteFooter({
			brand: { name: "Acme" },
			columns: [{ title: "Co", links: [{ label: "A", href: "/a" }] }],
		}),
		S.videoFacade({ provider: "youtube", id: "abc_123", title: "Tour" }),
		S.siteHeader({ brand: { name: "Acme" }, nav: [{ label: "Home", href: "/" }], overlay: true }),
		S.breadcrumbs({ items: [{ label: "Home", href: "/" }, { label: "Now" }] }),
		S.timeline({ items: [{ label: "2020", title: "Start" }] }),
		S.facts({ items: [{ value: "20", label: "years" }] }),
		S.section({ title: "T", body: "B", tone: "inverse" }),
		S.floatingLink({ href: "/chat", label: "Chat", icon: S.raw("<svg></svg>") }),
		S.carousel({ label: "News", interval: 4000, slides: [{ id: "a", label: "A", body: "x" }] }),
		S.teamGrid({ members: [{ name: "Ana", detail: "Bio" }] }),
		S.staticForm({
			action: "/x",
			fields: [S.formField({ name: "a", label: "A" })],
			submit: "Send",
		}),
	];

	it("none emits a script, an island, an inline event handler or an inline style", () => {
		for (const html of all()) {
			expect(html).not.toMatch(/<script|astro-island|client:|\son[a-z]+=|\sstyle=/i);
		}
	});

	it("escapes text and neutralises a script URL", () => {
		const html = S.cardGrid({
			items: [
				{ title: `<img src=x onerror=alert(1)>`, href: "javascript:alert(1)", text: `"><b>` },
			],
		});
		const root = mount(html);
		expect(root.querySelector("img")).toBeNull();
		expect(root.querySelector("b")).toBeNull();
		expect(root.querySelector("a")?.getAttribute("href")).toBe("#");
		expect(root.querySelector(".ca-mk-card__title")?.textContent).toBe(
			"<img src=x onerror=alert(1)>"
		);
	});

	it("raw() is the only way to write markup", () => {
		const root = mount(S.cardGrid({ items: [{ title: "A", text: S.raw("<em>x</em>") }] }));
		expect(root.querySelector(".ca-mk-card__text em")?.textContent).toBe("x");
	});
});

describe("hero (#753)", () => {
	it("cover: one h1, an eager image with its box, the actions and the highlights", () => {
		const root = mount(
			S.hero({
				tag: "New",
				title: "See the coast",
				text: "Trips",
				image: { ...img, alt: "" },
				actions: [
					{ label: "Book", href: "/book" },
					{ label: "Call", href: "tel:+5511", variant: "secondary" },
				],
				highlights: [{ value: "20", label: "years" }],
			})
		);
		expect(root.querySelectorAll("h1")).toHaveLength(1);
		const i = root.querySelector("img");
		expect(i?.getAttribute("fetchpriority")).toBe("high");
		expect(i?.hasAttribute("loading")).toBe(false);
		expect(i?.getAttribute("width")).toBe("800");
		expect(i?.getAttribute("alt")).toBe("");
		expect(root.querySelectorAll(".ca-mk-btn--primary")).toHaveLength(1);
		expect(root.querySelectorAll(".ca-mk-btn--secondary")).toHaveLength(1);
		expect(root.querySelector(".ca-mk-hero__highlights")?.textContent).toContain("20 years");
		expect(root.querySelector(".ca-mk-hero")?.getAttribute("data-variant")).toBe("cover");
	});

	it("split without an image: the media sits beside the text", () => {
		const root = mount(S.hero({ title: "T", media: S.raw("<p id=m>m</p>"), headingLevel: 2 }));
		expect(root.querySelector(".ca-mk-hero")?.getAttribute("data-variant")).toBe("split");
		expect(root.querySelector(".ca-mk-hero__media #m")).not.toBeNull();
		expect(root.querySelector("h2")).not.toBeNull();
	});
});

describe("card grid, team, logos, gallery, contacts (#753)", () => {
	it("a linked card is one link on its title, an unlinked one has none", () => {
		const root = mount(
			S.cardGrid({ columns: 4, items: [{ title: "A", href: "/a" }, { title: "B" }] })
		);
		expect(root.querySelector("ul")?.getAttribute("data-cols")).toBe("4");
		const cards = root.querySelectorAll("li.ca-mk-card");
		expect(cards[0]?.querySelectorAll("a")).toHaveLength(1);
		expect(cards[0]?.querySelector("h3 a")?.textContent).toBe("A");
		expect(cards[1]?.querySelectorAll("a")).toHaveLength(0);
	});

	it("overlay: marks the grid, and the cards whose photo carries the text (#1837)", () => {
		const items = [{ title: "A", href: "/a", image: img }, { title: "B" }];
		const root = mount(S.cardGrid({ variant: "overlay", items }));
		expect(root.querySelector("ul")?.dataset.variant).toBe("overlay");
		const cards = root.querySelectorAll<HTMLElement>("li.ca-mk-card");
		expect(cards[0]?.hasAttribute("data-media")).toBe(true);
		// A card without a photo keeps the default look: light text would sit on the card surface.
		expect(cards[1]?.hasAttribute("data-media")).toBe(false);
		// Same markup order as the default card: only the layout changes.
		expect(cards[0]?.querySelector(".ca-mk-card__img + .ca-mk-card__body")).not.toBeNull();
		const plain = mount(S.cardGrid({ items }));
		expect(plain.querySelector("ul")?.hasAttribute("data-variant")).toBe(false);
		expect(plain.querySelector("[data-media]")).toBeNull();
	});

	it("an external link opens in a new tab safely and says so, in the locale", () => {
		const root = mount(
			S.cardGrid({
				locale: "pt-BR",
				items: [{ title: "A", href: "https://x.test", external: true }],
			})
		);
		const a = root.querySelector("a");
		expect(a?.getAttribute("target")).toBe("_blank");
		expect(a?.getAttribute("rel")).toBe("noopener noreferrer");
		expect(a?.querySelector(".ca-sr-only")?.textContent).toBe("(abre em nova aba)");
	});

	it("team: the photo is named after the person, socials are labelled links", () => {
		const root = mount(
			S.teamGrid({
				members: [
					{
						name: "Ana Souza",
						role: "Guide",
						city: "Santos",
						photo: img,
						links: [{ label: "Ana on LinkedIn", href: "https://l.test" }],
					},
				],
			})
		);
		expect(root.querySelector("img")?.getAttribute("alt")).toBe("Ana Souza");
		expect(root.querySelector(".ca-mk-member__link")?.textContent).toBe("Ana on LinkedIn");
	});

	it("team polaroid: marks the grid the frames are styled from (#1837)", () => {
		const members = [{ name: "Ana", city: "Santos", photo: img }];
		const list = mount(S.teamGrid({ variant: "polaroid", members })).querySelector("ul");
		expect(list?.getAttribute("data-variant")).toBe("polaroid");
		expect(list?.querySelector(".ca-mk-member__city")?.textContent).toBe("Santos");
		expect(mount(S.teamGrid({ members })).querySelector("ul")?.hasAttribute("data-variant")).toBe(
			false
		);
	});

	it("logos: the image is named after the brand and linked when it has an href", () => {
		const root = mount(
			S.logoGrid({
				items: [
					{ name: "Acme", logo: img, href: "/acme", text: "Partner" },
					{ name: "Zed", logo: img },
				],
			})
		);
		expect(root.querySelectorAll("img")[0]?.getAttribute("alt")).toBe("Acme");
		expect(root.querySelectorAll("a")).toHaveLength(1);
		expect(root.querySelector(".ca-mk-logo__text")?.textContent).toBe("Partner");
	});

	it("gallery: every image has its alt and srcset/sizes pass through, lazily", () => {
		const root = mount(
			S.gallery({
				images: [
					{
						...img,
						alt: "Beach",
						srcset: "/a.jpg 1x, /b.jpg 2x",
						sizes: "50vw",
						caption: "Sunset",
					},
				],
			})
		);
		const i = root.querySelector("img");
		expect(i?.getAttribute("alt")).toBe("Beach");
		expect(i?.getAttribute("srcset")).toBe("/a.jpg 1x, /b.jpg 2x");
		expect(i?.getAttribute("loading")).toBe("lazy");
		expect(root.querySelector("figcaption")?.textContent).toBe("Sunset");
	});

	it("contacts: <address> with tel (digits only), mailto and the map link", () => {
		const root = mount(
			S.contactCards({
				items: [
					{
						title: "HQ",
						address: ["Rua A, 1", "Santos"],
						phone: "+55 (13) 5555-0000",
						email: "hi@acme.test",
						mapHref: "https://maps.test/x",
						mapLabel: "Map",
					},
				],
			})
		);
		expect(root.querySelector("address")).not.toBeNull();
		expect(root.querySelector('a[href^="tel:"]')?.getAttribute("href")).toBe("tel:+551355550000");
		expect(root.querySelector('a[href="mailto:hi@acme.test"]')).not.toBeNull();
		expect(root.querySelector("address br")).not.toBeNull();
	});
});

describe("faq and footer (#753)", () => {
	it("faq is native <details>; `exclusive` shares one name; `open` opens it", () => {
		const root = mount(
			S.faq({
				exclusive: "q",
				items: [
					{ question: "Q1", answer: "A1", open: true },
					{ question: "Q2", answer: S.raw("<b>A2</b>") },
				],
			})
		);
		const d = root.querySelectorAll("details");
		expect(d).toHaveLength(2);
		expect(d[0]?.hasAttribute("open")).toBe(true);
		expect(d[1]?.hasAttribute("open")).toBe(false);
		expect(d[0]?.getAttribute("name")).toBe("q");
		expect(d[1]?.querySelector("summary")?.textContent).toBe("Q2");
		expect(d[1]?.querySelector("b")).not.toBeNull();
	});

	it("footer: named columns, labelled socials, the legal line", () => {
		const root = mount(
			S.siteFooter({
				brand: { name: "Acme", text: "Travel" },
				columns: [{ title: "Company", links: [{ label: "About", href: "/about" }] }],
				socials: [{ label: "Instagram", href: "https://i.test", external: true }],
				legal: "© 2026 Acme",
				locale: "pt-BR",
			})
		);
		expect(root.querySelector("footer")).not.toBeNull();
		expect(root.querySelector("nav")?.getAttribute("aria-label")).toBe("Company");
		expect(root.querySelector("h2")?.textContent).toBe("Company");
		expect(root.querySelector(".ca-mk-footer__socials")?.getAttribute("aria-label")).toBe(
			"Redes sociais"
		);
		expect(root.querySelector(".ca-mk-footer__legal")?.textContent).toBe("© 2026 Acme");
	});
});

describe("video facade (#753)", () => {
	it("is a link to the video with an accessible name and the player in data", () => {
		const root = mount(
			S.videoFacade({ provider: "youtube", id: "abc_123", title: "Tour", ratio: "4 / 3" })
		);
		const a = root.querySelector("a");
		expect(a?.getAttribute("href")).toBe("https://www.youtube.com/watch?v=abc_123");
		expect(a?.querySelector(".ca-sr-only")?.textContent).toBe("Play video: Tour");
		expect(root.querySelector("[data-ca-video]")?.getAttribute("data-embed")).toContain(
			"youtube-nocookie.com/embed/abc_123"
		);
		expect(root.querySelector("[data-ca-video]")?.getAttribute("style")).toBe(
			"--ca-mk-video-ratio:4 / 3"
		);
		expect(root.querySelector("img")?.getAttribute("src")).toContain("abc_123");
	});

	it("refuses an id or a ratio that could break out of its attribute", () => {
		expect(() => S.videoFacade({ provider: "youtube", id: `a"onload=x`, title: "t" })).toThrow(
			"invalid"
		);
		expect(() =>
			S.videoFacade({ provider: "youtube", id: "ok", title: "t", ratio: `1;x:y` })
		).toThrow("invalid ratio");
	});

	it("with enhanceVideoFacades a click puts the player in and focuses it; the link is kept without it", () => {
		const root = mount(S.videoFacade({ provider: "vimeo", id: "123", title: "Tour", poster: img }));
		const off = S.enhanceVideoFacades(root);
		const click = new MouseEvent("click", { bubbles: true, cancelable: true });
		root.querySelector("a")?.dispatchEvent(click);
		expect(click.defaultPrevented).toBe(true);
		const f = root.querySelector("iframe");
		expect(f?.getAttribute("src")).toBe("https://player.vimeo.com/video/123?autoplay=1&dnt=1");
		expect(f?.getAttribute("title")).toBe("Tour");
		expect(root.querySelector("a")).toBeNull();
		expect(document.activeElement).toBe(f);
		off();
	});
});

describe("static form markup (#755)", () => {
	const field = (
		o: Partial<Parameters<typeof S.formField>[0]> & { kind?: never } = {},
		kind?: Parameters<typeof S.formField>[0]["kind"]
	) =>
		mount(S.formField({ name: "f", label: "Label", kind, ...o })).querySelector(
			".ca-sform__control"
		) as HTMLElement;

	it("email gets the email keyboard and no auto-capital; tel the phone one; number the numeric one", () => {
		const e = field({}, "email");
		expect(e.getAttribute("type")).toBe("email");
		expect(e.getAttribute("inputmode")).toBe("email");
		expect(e.getAttribute("autocapitalize")).toBe("none");
		expect(e.getAttribute("autocomplete")).toBe("email");
		expect(e.getAttribute("enterkeyhint")).toBe("next");
		expect(field({}, "tel").getAttribute("inputmode")).toBe("tel");
		expect(field({ attrs: { pattern: "[0-9]*" } }, "number").getAttribute("inputmode")).toBe(
			"numeric"
		);
	});

	it("the label is tied to the control and the description is read after it", () => {
		const root = mount(
			S.formField({ name: "n", label: "Name", required: true, description: "As on your ID" })
		);
		const c = root.querySelector("input");
		expect(root.querySelector("label")?.getAttribute("for")).toBe(c?.id as string);
		expect(c?.hasAttribute("required")).toBe(true);
		expect(root.querySelector(`#${c?.getAttribute("aria-describedby")}`)?.textContent).toBe(
			"As on your ID"
		);
	});

	it("`attrs` override the hints of the kind", () => {
		expect(
			field({ attrs: { autocomplete: "work email" } }, "email").getAttribute("autocomplete")
		).toBe("work email");
	});

	it("select and textarea render, optional says so in the locale", () => {
		const root = mount(
			S.formField({
				name: "s",
				label: "Topic",
				kind: "select",
				value: "b",
				optional: true,
				locale: "pt-BR",
				options: [
					{ value: "a", label: "A" },
					{ value: "b", label: "B" },
				],
			})
		);
		expect(root.querySelector("option[selected]")?.getAttribute("value")).toBe("b");
		expect(root.querySelector(".ca-sform__optional")?.textContent).toBe("(opcional)");
		expect(
			mount(S.formField({ name: "t", label: "T", kind: "textarea" })).querySelector("textarea")
		).not.toBeNull();
	});

	it("the form posts by itself and carries a focusable status line that is not a live region", () => {
		const root = mount(
			S.staticForm({
				action: "/api/lead",
				fields: [
					S.formField({ name: "a", label: "A" }),
					S.formCheckbox({ name: "ok", label: "I agree", required: true }),
				],
				submit: "Send",
				label: "Contact",
			})
		);
		const f = root.querySelector("form");
		expect(f?.getAttribute("action")).toBe("/api/lead");
		expect(f?.getAttribute("method")).toBe("post");
		expect(f?.getAttribute("aria-label")).toBe("Contact");
		const s = root.querySelector("[data-ca-form-status]");
		expect(s?.hasAttribute("role")).toBe(false);
		expect(s?.hasAttribute("aria-live")).toBe(false);
		expect(s?.getAttribute("tabindex")).toBe("-1");
		expect(root.querySelector('input[type="checkbox"]')?.hasAttribute("required")).toBe(true);
		expect(root.querySelector('button[type="submit"]')?.textContent).toBe("Send");
	});
});

describe("siteHeader markup (#754)", () => {
	const nav = () =>
		mount(
			S.siteHeader({
				brand: { name: "Acme" },
				nav: [
					{ label: "Home", href: "/", current: true },
					{
						label: "Products",
						items: [
							{ label: "One", href: "/one", description: "First" },
							{ label: "Two", href: "/two" },
						],
					},
				],
				actions: [{ label: "Book", href: "/book" }],
			})
		);

	it("one <details> holds a named <nav>; groups are exclusive <details> sharing a name", () => {
		const root = nav();
		const menu = root.querySelector("details.ca-mk-nav__menu");
		expect(menu?.querySelector(":scope > summary")?.textContent).toBe("Menu");
		expect(menu?.querySelector("nav")?.getAttribute("aria-label")).toBe("Main");
		const g = root.querySelector("details.ca-mk-nav__group");
		expect(g?.getAttribute("name")).toBe("ca-mk-nav");
		expect(g?.querySelectorAll("a")).toHaveLength(2);
		expect(g?.querySelector(".ca-mk-nav__desc")?.textContent).toBe("First");
		expect(root.querySelector('a[aria-current="page"]')?.textContent).toBe("Home");
		expect(root.querySelector(".ca-mk-nav__actions .ca-mk-btn")?.textContent).toBe("Book");
	});

	it("is closed by default (no `open` attribute) so a phone starts with the bar only", () => {
		expect(nav().querySelector("details[open]")).toBeNull();
	});

	it("speaks pt-BR", () => {
		const root = mount(S.siteHeader({ brand: { name: "A" }, nav: [], locale: "pt-BR" }));
		expect(root.querySelector("nav")?.getAttribute("aria-label")).toBe("Principal");
	});

	it("writes an inline SVG logo that takes the text colour, named by the brand (#2081)", () => {
		const svg = '<svg viewBox="0 0 10 10"><path fill="currentColor" d="M0 0h10v10z"/></svg>';
		const root = mount(S.siteHeader({ brand: { name: "Acme", logo: S.raw(svg) }, nav: [] }));
		const link = root.querySelector("a.ca-mk-nav__brand");
		expect(link?.getAttribute("aria-label")).toBe("Acme");
		expect(
			link?.querySelector(".ca-mk-nav__logo[aria-hidden='true'] > svg path")?.getAttribute("fill")
		).toBe("currentColor");
		expect(link?.querySelector("img")).toBeNull();
	});

	it("lists the languages with hreflang and lang, the current one marked (#2081)", () => {
		const root = mount(
			S.siteHeader({
				brand: { name: "Acme" },
				nav: [],
				locale: "pt-BR",
				languages: [
					{ label: "PT", href: "/", lang: "pt-BR", current: true },
					{ label: "EN", href: "/en/", lang: "en" },
				],
			})
		);
		const list = root.querySelector("nav ul.ca-mk-nav__langs");
		expect(list?.getAttribute("aria-label")).toBe("Idioma");
		const links = [...(list?.querySelectorAll("a") ?? [])].map((a) => [
			a.textContent,
			a.getAttribute("hreflang"),
			a.getAttribute("lang"),
			a.getAttribute("aria-current"),
		]);
		expect(links).toEqual([
			["PT", "pt-BR", "pt-BR", "true"],
			["EN", "en", "en", null],
		]);
	});
});

describe("enhanceSiteNav (#754)", () => {
	let off: () => void = () => {};
	const media = { matches: false };
	beforeEach(() => {
		off();
		(window as unknown as { matchMedia: unknown }).matchMedia = () => ({
			get matches() {
				return media.matches;
			},
			addEventListener() {},
			removeEventListener() {},
		});
		media.matches = false;
	});
	const setup = () => {
		const root = mount(
			S.siteHeader({
				brand: { name: "Acme" },
				nav: [
					{ label: "Products", items: [{ label: "One", href: "/one" }] },
					{ label: "Other", items: [{ label: "Two", href: "/two" }] },
				],
			})
		);
		off = S.enhanceSiteNav(root);
		const menu = root.querySelector("details.ca-mk-nav__menu") as HTMLDetailsElement;
		const groups = [...root.querySelectorAll("details.ca-mk-nav__group")] as HTMLDetailsElement[];
		return { root, menu, groups };
	};
	const key = (k: string) =>
		document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));

	it("opens the menu on a wide screen and closes it on a phone", () => {
		media.matches = true;
		expect(setup().menu.open).toBe(true);
		off();
		media.matches = false;
		expect(setup().menu.open).toBe(false);
	});

	it("Escape closes the open dropdown and focuses its trigger", () => {
		media.matches = true;
		const { groups } = setup();
		(groups[0] as HTMLDetailsElement).open = true;
		key("Escape");
		expect((groups[0] as HTMLDetailsElement).open).toBe(false);
		expect(document.activeElement).toBe((groups[0] as HTMLDetailsElement).querySelector("summary"));
	});

	it("Escape on a phone closes the menu and focuses its button", () => {
		const { menu } = setup();
		menu.open = true;
		key("Escape");
		expect(menu.open).toBe(false);
		expect(document.activeElement).toBe(menu.querySelector(":scope > summary"));
	});

	it("a press outside closes the dropdown; a press inside it does not", () => {
		media.matches = true;
		const { groups, root } = setup();
		(groups[0] as HTMLDetailsElement).open = true;
		(groups[0] as HTMLDetailsElement)
			.querySelector("a")
			?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
		expect((groups[0] as HTMLDetailsElement).open).toBe(true);
		const out = document.createElement("p");
		document.body.append(out);
		out.dispatchEvent(new Event("pointerdown", { bubbles: true }));
		expect((groups[0] as HTMLDetailsElement).open).toBe(false);
		void root;
	});

	it("takes its listeners away", () => {
		media.matches = true;
		const { groups } = setup();
		off();
		(groups[0] as HTMLDetailsElement).open = true;
		key("Escape");
		expect((groups[0] as HTMLDetailsElement).open).toBe(true);
	});
});

describe("breadcrumbs", () => {
	const items = [{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, { label: "Item" }];

	it("a named nav with an ordered list: links, then the current page as a span", () => {
		const root = mount(S.breadcrumbs({ items }));
		const nav = root.querySelector("nav.ca-mk-crumbs");
		expect(nav?.getAttribute("aria-label")).toBe("Breadcrumb");
		expect(nav?.querySelectorAll("ol > li")).toHaveLength(3);
		expect([...root.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([
			"/",
			"/shop",
		]);
		const last = root.querySelector("li:last-child > *");
		expect(last?.tagName).toBe("SPAN");
		expect(last?.getAttribute("aria-current")).toBe("page");
	});

	it("the separators are not text: the list reads as its labels alone", () => {
		expect(mount(S.breadcrumbs({ items })).querySelector("nav")?.textContent).toBe("HomeShopItem");
	});

	it("the last item is the current page even when it has an href; a middle one without href is text", () => {
		const root = mount(
			S.breadcrumbs({
				items: [{ label: "A" }, { label: "B", href: "/b" }, { label: "C", href: "/c" }],
			})
		);
		expect(root.querySelectorAll("a")).toHaveLength(1);
		expect(root.querySelector('[aria-current="page"]')?.textContent).toBe("C");
	});

	it("takes a label, a tone and rich labels; escapes the rest; neutralises a script URL", () => {
		const root = mount(
			S.breadcrumbs({
				label: "Trail",
				tone: "media",
				items: [
					{ label: S.raw("R<sup>®</sup>"), href: "javascript:alert(1)" },
					{ label: "<b>x</b>" },
				],
			})
		);
		expect(root.querySelector("nav")?.getAttribute("aria-label")).toBe("Trail");
		expect(root.querySelector("nav")?.getAttribute("data-tone")).toBe("media");
		expect(root.querySelector("a sup")?.textContent).toBe("®");
		expect(root.querySelector("a")?.getAttribute("href")).toBe("#");
		expect(root.querySelector("b")).toBeNull();
	});

	it("speaks pt-BR", () => {
		const root = mount(S.breadcrumbs({ items, locale: "pt-BR" }));
		expect(root.querySelector("nav")?.getAttribute("aria-label")).toBe("Trilha de navegação");
	});
});

describe("hero: rich title and breadcrumbs", () => {
	it("puts a plain-text kicker right above the title, after the tag pill", () => {
		const root = mount(S.hero({ title: "T", tag: "New", kicker: S.raw("Since <b>2004</b>") }));
		const copy = [...(root.querySelector(".ca-mk-hero__copy")?.children ?? [])];
		expect(copy.map((e) => e.className)).toEqual([
			"ca-mk-hero__tag",
			"ca-mk-hero__kicker",
			"ca-mk-hero__title",
		]);
		expect(root.querySelector(".ca-mk-hero__kicker b")?.textContent).toBe("2004");
		expect(mount(S.hero({ title: "T" })).querySelector(".ca-mk-hero__kicker")).toBeNull();
	});

	it("a string title is escaped as before; raw() writes markup", () => {
		expect(mount(S.hero({ title: "<i>a</i> & b" })).querySelector("h1")?.textContent).toBe(
			"<i>a</i> & b"
		);
		const root = mount(S.hero({ title: S.raw("Acme<sup>®</sup>") }));
		expect(root.querySelector("h1 sup")?.textContent).toBe("®");
	});

	it("breadcrumbs sit above the title, inside the copy", () => {
		const crumbs = S.raw(S.breadcrumbs({ items: [{ label: "Home", href: "/" }, { label: "T" }] }));
		const root = mount(S.hero({ title: "T", image: img, breadcrumbs: crumbs }));
		const nav = root.querySelector(".ca-mk-hero__copy nav.ca-mk-crumbs");
		const h1 = root.querySelector("h1") as Element;
		expect(nav).not.toBeNull();
		expect((nav as Element).compareDocumentPosition(h1) & 4).toBe(4);
	});
});

describe("timeline, facts, section", () => {
	it("timeline: an ordered list of label, heading and text; the heading level is chosen", () => {
		const root = mount(
			S.timeline({
				items: [
					{ label: "2019", title: "Founded", text: "Two people." },
					{ label: S.raw("<b>2022</b>"), title: S.raw("Grew<sup>1</sup>") },
				],
			})
		);
		const items = root.querySelectorAll("ol.ca-mk-timeline > li");
		expect(items).toHaveLength(2);
		expect(items[0]?.querySelector(".ca-mk-timeline__label")?.textContent).toBe("2019");
		expect(items[0]?.querySelector("h3")?.textContent).toBe("Founded");
		expect(items[0]?.querySelector(".ca-mk-timeline__text")?.textContent).toBe("Two people.");
		expect(items[1]?.querySelector(".ca-mk-timeline__label b")?.textContent).toBe("2022");
		expect(items[1]?.querySelector(".ca-mk-timeline__text")).toBeNull();
		expect(
			mount(S.timeline({ headingLevel: 2, items: [{ label: "1", title: "x" }] })).querySelector(
				"h2"
			)
		).not.toBeNull();
	});

	it("facts: a description list whose term is the label; the value follows it in the markup", () => {
		const root = mount(
			S.facts({
				items: [
					{ value: S.raw("20<small>+</small>"), label: "years" },
					{ value: "3", label: "<x>" },
				],
			})
		);
		const rows = root.querySelectorAll("dl.ca-mk-facts > div");
		expect(rows).toHaveLength(2);
		expect(rows[0]?.children[0]?.tagName).toBe("DT");
		expect(rows[0]?.children[0]?.textContent).toBe("years");
		expect(rows[0]?.children[1]?.tagName).toBe("DD");
		expect(rows[0]?.querySelector("dd small")?.textContent).toBe("+");
		expect(rows[1]?.querySelector("dt")?.textContent).toBe("<x>");
	});

	it("facts: tone brand marks the list; the default tone adds no attribute", () => {
		const items = [{ value: "20", label: "years" }];
		expect(mount(S.facts({ items, tone: "brand" })).querySelector("dl")?.dataset.tone).toBe(
			"brand"
		);
		expect(mount(S.facts({ items })).querySelector("dl")?.hasAttribute("data-tone")).toBe(false);
		expect(
			mount(S.facts({ items, tone: "default" }))
				.querySelector("dl")
				?.hasAttribute("data-tone")
		).toBe(false);
	});

	it("section: a band labelled by its title, with intro, body and outro", () => {
		const root = mount(
			S.section({
				id: "why",
				title: "Why us",
				intro: "Short.",
				outro: S.raw("<a href='/x'>More</a>"),
				body: S.raw(S.facts({ items: [{ value: "1", label: "a" }] })),
			})
		);
		const s = root.querySelector("section.ca-mk-section");
		expect(s?.getAttribute("id")).toBe("why");
		const h = s?.querySelector("h2");
		expect(h?.textContent).toBe("Why us");
		expect(s?.getAttribute("aria-labelledby")).toBe(h?.getAttribute("id") as string);
		expect(root.querySelectorAll(`#${h?.getAttribute("id")}`)).toHaveLength(1);
		expect(s?.querySelector(".ca-mk-section__intro")?.textContent).toBe("Short.");
		expect(s?.querySelector(".ca-mk-section__body dl.ca-mk-facts")).not.toBeNull();
		expect(s?.querySelector(".ca-mk-section__outro a")?.getAttribute("href")).toBe("/x");
	});

	it("section: no title, no heading and no aria-labelledby; the tone is a data attribute", () => {
		const root = mount(S.section({ body: "B" }));
		const s = root.querySelector("section");
		expect(s?.querySelector("h2, h3")).toBeNull();
		expect(s?.hasAttribute("aria-labelledby")).toBe(false);
		expect(s?.hasAttribute("data-theme-scope")).toBe(false);
		expect(
			mount(S.section({ body: "B", tone: "muted" }))
				.querySelector("section")
				?.getAttribute("data-tone")
		).toBe("muted");
	});

	it("section: inverse takes the dark theme scope; the heading level is 2 or 3; text is escaped", () => {
		const root = mount(
			S.section({ title: "<i>t</i>", headingLevel: 3, body: "<b>b</b>", tone: "inverse" })
		);
		const s = root.querySelector("section");
		expect(s?.getAttribute("data-theme-scope")).toBe("dark");
		expect(s?.querySelector("h3")?.textContent).toBe("<i>t</i>");
		expect(root.querySelector("b, i")).toBeNull();
	});

	it("two sections with different titles never share a title id", () => {
		const root = mount(S.section({ title: "A", body: "" }) + S.section({ title: "B", body: "" }));
		const ids = [...root.querySelectorAll("h2")].map((h) => h.id);
		expect(new Set(ids).size).toBe(2);
	});
});

describe("gallery columns", () => {
	const images = Array.from({ length: 8 }, (_, i) => ({ ...img, alt: `p${i}` }));
	it("carries its column count: 3 by default, 2 or 4 on request", () => {
		expect(mount(S.gallery({ images })).querySelector("ul")?.getAttribute("data-cols")).toBe("3");
		expect(
			mount(S.gallery({ images, columns: 4 }))
				.querySelector("ul")
				?.getAttribute("data-cols")
		).toBe("4");
		expect(
			mount(S.gallery({ images, columns: 2 }))
				.querySelector("ul")
				?.getAttribute("data-cols")
		).toBe("2");
	});
});

describe("StaticLink icon, hreflang and lang", () => {
	const icon = S.raw("<svg><path/></svg>");
	it("an action puts its icon, hidden from assistive tech, before the text", () => {
		const a = mount(S.actions([{ label: "Call", href: "/c", icon }])).querySelector("a") as Element;
		expect(a.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
		expect(a.firstElementChild?.querySelector("svg")).not.toBeNull();
		expect(a.textContent).toBe("Call");
	});

	it("hreflang and lang reach the <a>", () => {
		const a = mount(
			S.actions([{ label: "EN", href: "/en", hreflang: "en", lang: "en" }])
		).querySelector("a");
		expect(a?.getAttribute("hreflang")).toBe("en");
		expect(a?.getAttribute("lang")).toBe("en");
		expect(
			mount(S.actions([{ label: "x", href: "/" }]))
				.querySelector("a")
				?.hasAttribute("lang")
		).toBe(false);
	});

	it("an icon-only footer social keeps its name as visually hidden text", () => {
		const a = mount(
			S.siteFooter({
				socials: [{ label: "Instagram", href: "https://i.test", icon, external: true }],
			})
		).querySelector(".ca-mk-footer__socials a") as Element;
		expect(a.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
		expect(a.querySelector(".ca-sr-only")?.textContent).toBe("Instagram");
		expect(a.textContent).toContain("Instagram");
	});

	it("a header nav link takes an icon and a language", () => {
		const a = mount(
			S.siteHeader({
				brand: { name: "A" },
				nav: [{ label: "EN", href: "/en", icon, hreflang: "en" }],
			})
		).querySelector(".ca-mk-nav__link") as Element;
		expect(a.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
		expect(a.getAttribute("hreflang")).toBe("en");
	});
});

describe("team detail popover", () => {
	const html = () =>
		S.teamGrid({
			id: "team",
			members: [
				{
					name: "Ana",
					role: "CEO",
					photo: { src: "/ana.jpg", alt: "" },
					detail: S.raw("<p>Bio <em>here</em></p>"),
				},
				{ name: "Bia" },
				{ name: "Caio", detail: "Plain <b>text</b>" },
			],
		});

	it("a member with detail has a button that opens a native popover with photo, name, role and detail", () => {
		const root = mount(html());
		const btn = root.querySelector("button[popovertarget]") as Element;
		const pop = root.querySelector(`[popover]#${btn.getAttribute("popovertarget")}`) as Element;
		expect(pop).not.toBeNull();
		expect(btn.getAttribute("type")).toBe("button");
		expect(btn.textContent).toBe("Ana");
		expect(pop.querySelector("img")?.getAttribute("src")).toBe("/ana.jpg");
		expect(pop.textContent).toContain("Ana");
		expect(pop.textContent).toContain("CEO");
		expect(pop.querySelector("em")?.textContent).toBe("here");
		expect(pop.getAttribute("role")).toBe("dialog");
		expect(root.querySelector(`#${pop.getAttribute("aria-labelledby")}`)?.textContent).toBe("Ana");
	});

	it("only the members with detail get one; ids are unique; the heading keeps the name", () => {
		const root = mount(html());
		expect(root.querySelectorAll("button[popovertarget]")).toHaveLength(2);
		expect(root.querySelectorAll("[popover]")).toHaveLength(2);
		const ids = [...root.querySelectorAll("[id]")].map((e) => e.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(root.querySelector(".ca-mk-member__name")?.textContent).toBe("Ana");
	});

	it("a plain-string detail is escaped", () => {
		expect(mount(html()).querySelector("b")).toBeNull();
	});

	it("a grid with no detail has no button and no popover", () => {
		const root = mount(S.teamGrid({ members: [{ name: "Bia" }] }));
		expect(root.querySelector("button, [popover]")).toBeNull();
	});
});

describe("card badge and footer, contact image", () => {
	it("a card takes a badge and a footer slot, both rich", () => {
		const root = mount(
			S.cardGrid({
				items: [
					{ title: "A", image: img, badge: S.raw("<b>New</b>"), footer: "From $9" },
					{ title: "B" },
				],
			})
		);
		const [a, b] = root.querySelectorAll("li.ca-mk-card");
		expect(a?.querySelector(".ca-mk-card__badge b")?.textContent).toBe("New");
		expect(a?.querySelector(".ca-mk-card__footer")?.textContent).toBe("From $9");
		expect(b?.querySelector(".ca-mk-card__badge, .ca-mk-card__footer")).toBeNull();
	});

	it("a contact card puts its image first", () => {
		const root = mount(
			S.contactCards({ items: [{ title: "HQ", image: { ...img, alt: "Front" } }, { title: "B" }] })
		);
		const [a, b] = root.querySelectorAll("li.ca-mk-contact");
		expect(a?.firstElementChild?.tagName).toBe("IMG");
		expect(a?.firstElementChild?.getAttribute("alt")).toBe("Front");
		expect(b?.querySelector("img")).toBeNull();
	});
});

describe("overlay header", () => {
	it("menu fullscreen is a data attribute the phone layout reads (#1837)", () => {
		const header = (menu?: "panel" | "fullscreen") =>
			mount(S.siteHeader({ brand: { name: "A" }, nav: [], menu })).querySelector("header");
		expect(header("fullscreen")?.getAttribute("data-menu")).toBe("fullscreen");
		expect(header()?.hasAttribute("data-menu")).toBe(false);
	});

	it("overlay is a data attribute the stylesheet reads; the nav enhancer leaves it alone", () => {
		const header = (overlay?: boolean) =>
			mount(S.siteHeader({ brand: { name: "A" }, nav: [], overlay })).querySelector(
				"header"
			) as HTMLElement;
		expect(header().hasAttribute("data-overlay")).toBe(false);
		const h = header(true);
		expect(h.hasAttribute("data-overlay")).toBe(true);
		(window as unknown as { matchMedia: unknown }).matchMedia = () => ({
			matches: false,
			addEventListener() {},
			removeEventListener() {},
		});
		const off = S.enhanceSiteNav(document.body);
		expect([...h.attributes].map((x) => x.name).sort()).toEqual(["class", "data-overlay"]);
		off();
	});
});

describe("floatingLink", () => {
	it("a link with its label as the name; an icon is hidden from assistive tech", () => {
		const root = mount(
			S.floatingLink({ href: "/chat", label: "Chat with us", icon: S.raw("<svg></svg>") })
		);
		const a = root.querySelector("a.ca-mk-fab") as Element;
		expect(a.getAttribute("href")).toBe("/chat");
		expect(a.getAttribute("data-icon")).not.toBeNull();
		expect(a.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
		expect(a.querySelector(".ca-mk-fab__label")?.textContent).toBe("Chat with us");
	});

	it("without an icon the label is always shown (no data-icon); the URL is made safe; external opens a tab", () => {
		const a = mount(
			S.floatingLink({ href: "javascript:x", label: "Go", external: true })
		).querySelector("a") as Element;
		expect(a.hasAttribute("data-icon")).toBe(false);
		expect(a.getAttribute("href")).toBe("#");
		expect(a.getAttribute("target")).toBe("_blank");
		expect(a.getAttribute("rel")).toBe("noopener noreferrer");
	});
});

describe("carousel", () => {
	const slides = [
		{ id: "one", label: "First", body: "<one>" },
		{ id: "two", label: "Second", body: S.raw("<p>two</p>") },
		{ id: "three", label: "Third", body: "three" },
	];

	it("without script: the first slide is visible, the others hidden; a named region", () => {
		const root = mount(S.carousel({ slides, label: "News" }));
		const c = root.querySelector("[data-ca-carousel]") as Element;
		expect(c.getAttribute("aria-roledescription")).toBe("carousel");
		expect(c.getAttribute("aria-label")).toBe("News");
		const s = [...root.querySelectorAll(".ca-mk-carousel__slide")];
		expect(s.map((e) => e.hasAttribute("hidden"))).toEqual([false, true, true]);
		expect(s.map((e) => e.id)).toEqual(["one", "two", "three"]);
		expect(s[0]?.textContent).toBe("<one>");
		expect(s[1]?.querySelector("p")?.textContent).toBe("two");
		expect(root.querySelector("button, [role=tablist]")).toBeNull();
	});

	it("hero: marks the root the stacked, crossfading layout is styled from (#1837)", () => {
		const root = (variant?: "default" | "hero") =>
			mount(S.carousel({ slides, label: "N", variant })).querySelector("[data-ca-carousel]");
		expect(root("hero")?.getAttribute("data-variant")).toBe("hero");
		expect(root()?.hasAttribute("data-variant")).toBe(false);
	});

	it("writes the interval and the strings for the script; English by default", () => {
		const c = mount(S.carousel({ slides, label: "N", interval: 4000 })).querySelector(
			"[data-ca-carousel]"
		) as HTMLElement;
		expect(c.dataset.interval).toBe("4000");
		expect(c.dataset.pause).toBe("Pause");
		expect(c.dataset.play).toBe("Play");
		expect(c.dataset.slideOf).toBe("Slide {n} of {total}");
		const d = mount(
			S.carousel({
				slides,
				label: "N",
				pause: "Pausar",
				play: "Reproduzir",
				slideOf: "{n} de {total}",
			})
		).querySelector("[data-ca-carousel]") as HTMLElement;
		expect(d.dataset.pause).toBe("Pausar");
		expect(d.hasAttribute("data-interval")).toBe(false);
	});

	it("refuses a slide id that is not an id; an empty list writes nothing", () => {
		expect(() =>
			S.carousel({ label: "N", slides: [{ id: 'a"b', label: "x", body: "" }] })
		).toThrow();
		expect(S.carousel({ label: "N", slides: [] })).toBe("");
	});
});

describe("enhanceCarousel", () => {
	type Timer = { fn: () => void; ms: number; live: boolean };
	let timers: Timer[] = [];
	const realSet = globalThis.setInterval;
	const realClear = globalThis.clearInterval;
	const reduce = { matches: false };
	let off: () => void = () => {};
	beforeEach(() => {
		off();
		timers = [];
		reduce.matches = false;
		(globalThis as unknown as { setInterval: unknown }).setInterval = (
			fn: () => void,
			ms: number
		) => timers.push({ fn, ms, live: true });
		(globalThis as unknown as { clearInterval: unknown }).clearInterval = (id: number) => {
			if (timers[id - 1]) (timers[id - 1] as Timer).live = false;
		};
		(window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
			get matches() {
				return q.includes("reduce") ? reduce.matches : false;
			},
			addEventListener() {},
			removeEventListener() {},
		});
	});
	afterAll(() => {
		globalThis.setInterval = realSet;
		globalThis.clearInterval = realClear;
	});
	const slides = ["a", "b", "c"].map((id) => ({ id, label: id.toUpperCase(), body: `body ${id}` }));
	const setup = (interval?: number) => {
		const root = mount(S.carousel({ slides, label: "News", interval }));
		off = S.enhanceCarousel(root);
		const c = root.querySelector("[data-ca-carousel]") as HTMLElement;
		return {
			root,
			c,
			tabs: [...c.querySelectorAll<HTMLElement>('[role="tab"]')],
			panels: [...c.querySelectorAll<HTMLElement>(".ca-mk-carousel__slide")],
			toggle: c.querySelector<HTMLButtonElement>(".ca-mk-carousel__toggle"),
		};
	};
	const live = () => timers.filter((t) => t.live);
	const tick = () => live()[0]?.fn();
	const shown = (panels: HTMLElement[]) => panels.map((p) => !p.hasAttribute("hidden"));

	it("builds a tablist named after the slides; one tab selected; the others inert and hidden", () => {
		const { c, tabs, panels } = setup();
		expect(c.querySelector('[role="tablist"]')).not.toBeNull();
		expect(tabs.map((t) => t.textContent)).toEqual(["A", "B", "C"]);
		expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
		expect(tabs.map((t) => t.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
		expect(tabs[1]?.getAttribute("aria-controls")).toBe("b");
		expect(panels.map((p) => p.getAttribute("role"))).toEqual(["tabpanel", "tabpanel", "tabpanel"]);
		expect(panels[1]?.getAttribute("aria-labelledby")).toBe(tabs[1]?.id as string);
		expect(panels[1]?.getAttribute("aria-label")).toBe("Slide 2 of 3");
		expect(panels.map((p) => p.hasAttribute("inert"))).toEqual([false, true, true]);
		expect(shown(panels)).toEqual([true, false, false]);
	});

	it("a click on a tab shows its slide", () => {
		const { tabs, panels } = setup();
		tabs[2]?.click();
		expect(shown(panels)).toEqual([false, false, true]);
		expect(tabs[2]?.getAttribute("aria-selected")).toBe("true");
		expect(panels[0]?.hasAttribute("inert")).toBe(true);
		expect(panels[2]?.hasAttribute("inert")).toBe(false);
	});

	it("Arrow keys in the tablist move and wrap, focus follows; Home and End jump", () => {
		const { tabs, panels } = setup();
		const press = (el: HTMLElement | undefined, key: string) =>
			el?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
		press(tabs[0], "ArrowLeft");
		expect(shown(panels)).toEqual([false, false, true]);
		expect(document.activeElement).toBe(tabs[2] as Element);
		press(tabs[2], "ArrowRight");
		expect(shown(panels)).toEqual([true, false, false]);
		press(tabs[0], "End");
		expect(shown(panels)).toEqual([false, false, true]);
		press(tabs[2], "Home");
		expect(shown(panels)).toEqual([true, false, false]);
	});

	it("with no interval: no Pause button, no timer", () => {
		const { toggle } = setup();
		expect(toggle).toBeNull();
		expect(live()).toHaveLength(0);
	});

	it("with an interval: the Pause button is the first control and a timer rotates the slides", () => {
		const { c, toggle, panels } = setup(3000);
		expect(c.querySelector("button") === toggle).toBe(true);
		expect(toggle?.getAttribute("aria-label") ?? toggle?.textContent).toBe("Pause");
		expect(live()[0]?.ms).toBe(3000);
		tick();
		expect(shown(panels)).toEqual([false, true, false]);
		tick();
		tick();
		expect(shown(panels)).toEqual([true, false, false]);
	});

	it("Pause stops the timer and says Play; Play restarts it", () => {
		const { toggle } = setup(3000);
		toggle?.click();
		expect(live()).toHaveLength(0);
		expect(toggle?.getAttribute("aria-label")).toBe("Play");
		toggle?.click();
		expect(live()).toHaveLength(1);
		expect(toggle?.getAttribute("aria-label")).toBe("Pause");
	});

	it("hover and focus inside stop the rotation and give it back; an explicit pause is never undone", () => {
		const { c, toggle } = setup(3000);
		c.dispatchEvent(new Event("mouseenter"));
		expect(live()).toHaveLength(0);
		c.dispatchEvent(new Event("mouseleave"));
		expect(live()).toHaveLength(1);
		c.dispatchEvent(new Event("focusin", { bubbles: true }));
		expect(live()).toHaveLength(0);
		c.dispatchEvent(new Event("focusout", { bubbles: true }));
		expect(live()).toHaveLength(1);
		toggle?.click();
		c.dispatchEvent(new Event("mouseenter"));
		c.dispatchEvent(new Event("mouseleave"));
		c.dispatchEvent(new Event("focusout", { bubbles: true }));
		expect(live()).toHaveLength(0);
	});

	it("prefers-reduced-motion: no rotation until the user presses Play", () => {
		reduce.matches = true;
		const { toggle } = setup(3000);
		expect(live()).toHaveLength(0);
		expect(toggle?.getAttribute("aria-label")).toBe("Play");
		toggle?.click();
		expect(live()).toHaveLength(1);
	});

	it("the live region is off while rotating and polite when it is not", () => {
		const { c, toggle } = setup(3000);
		const region = c.querySelector("[aria-live]") as Element;
		expect(region.getAttribute("aria-live")).toBe("off");
		toggle?.click();
		expect(region.getAttribute("aria-live")).toBe("polite");
	});

	it("a swipe moves one slide; a tap does not", () => {
		const { c, panels } = setup();
		const vp = c.querySelector(".ca-mk-carousel__viewport") as Element;
		const at = (type: string, x: number) =>
			vp.dispatchEvent(new MouseEvent(type, { clientX: x, bubbles: true }));
		at("pointerdown", 200);
		at("pointerup", 205);
		expect(shown(panels)).toEqual([true, false, false]);
		at("pointerdown", 200);
		at("pointerup", 100);
		expect(shown(panels)).toEqual([false, true, false]);
		at("pointerdown", 100);
		at("pointerup", 200);
		expect(shown(panels)).toEqual([true, false, false]);
	});

	it("taking it away restores the no-script markup and stops the timer", () => {
		const { c, panels } = setup(3000);
		off();
		expect(live()).toHaveLength(0);
		expect(c.querySelector('[role="tablist"], button')).toBeNull();
		expect(panels.map((p) => p.hasAttribute("hidden"))).toEqual([false, true, true]);
		expect(panels.some((p) => p.hasAttribute("inert") || p.hasAttribute("role"))).toBe(false);
	});
});
