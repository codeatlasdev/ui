import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const S = await import("../src/lib/static/index.js");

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
		S.siteHeader({ brand: { name: "Acme" }, nav: [{ label: "Home", href: "/" }] }),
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
