import { afterAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

// #2081: the parts of the marketing blocks that need script or markup of their own ship as add-on entries, so a page
// that does not use them pays nothing in `./static` or `./static/carousel`.
const { carousel, enhanceCarousel } = await import("../../src/lib/static/carousel.js");
const { enhanceCarouselControls } = await import("../../src/lib/static/carousel-controls.js");
const { staticForm, formField } = await import("../../src/lib/static/index.js");
const { formHoneypot } = await import("../../src/lib/static/form-honeypot.js");

const slides = ["a", "b", "c"].map((id) => ({ id, label: id.toUpperCase(), body: `Slide ${id}` }));
const settle = () => new Promise((r) => setTimeout(r, 0));

function mounted(variant?: "hero") {
	document.body.innerHTML = carousel({ label: "News", slides, variant });
	const c = document.querySelector<HTMLElement>("[data-ca-carousel]")!;
	const offCarousel = enhanceCarousel(document);
	return { c, offCarousel };
}
const shown = (c: HTMLElement) =>
	[...c.querySelectorAll<HTMLElement>(".ca-mk-carousel__slide")].findIndex((s) => !s.hidden);
const count = (c: HTMLElement) => c.querySelector(".ca-mk-carousel__count")?.textContent;
const step = (c: HTMLElement, name: string) =>
	c.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;

describe("enhanceCarouselControls (#2081)", () => {
	it("adds previous and next buttons and an n / total counter that follow the tabs", async () => {
		const { c, offCarousel } = mounted("hero");
		const off = enhanceCarouselControls(document);
		expect(count(c)).toBe("1 / 3");
		expect(c.querySelector(".ca-mk-carousel__count")?.getAttribute("aria-hidden")).toBe("true");
		step(c, "Next slide").click();
		expect(shown(c)).toBe(1);
		await settle();
		expect(count(c)).toBe("2 / 3");
		step(c, "Previous slide").click();
		step(c, "Previous slide").click();
		expect(shown(c)).toBe(2);
		// A tab chosen directly (or the rotation) moves the counter too.
		c.querySelector<HTMLButtonElement>('[role="tab"]')!.click();
		await settle();
		expect(count(c)).toBe("1 / 3");
		off();
		expect(c.querySelector(".ca-mk-carousel__count, .ca-mk-carousel__step")).toBeNull();
		offCarousel();
	});

	it("takes the words of the buttons, and leaves a carousel without its script alone", () => {
		const { c, offCarousel } = mounted();
		const off = enhanceCarouselControls(document, { previous: "Anterior", next: "Próximo" });
		expect(step(c, "Anterior")).not.toBeNull();
		expect(step(c, "Próximo")).not.toBeNull();
		off();
		offCarousel();
		document.body.innerHTML = carousel({ label: "News", slides });
		enhanceCarouselControls(document);
		expect(document.querySelector(".ca-mk-carousel__step")).toBeNull();
	});
});

describe("formHoneypot (#2081)", () => {
	it("is a field a person never meets: hidden from view and from assistive tech, out of the Tab order", () => {
		document.body.innerHTML = staticForm({
			action: "/contact",
			submit: "Send",
			fields: [
				formField({ name: "email", label: "Email", kind: "email" }),
				formHoneypot("website"),
			],
		});
		const input = document.querySelector<HTMLInputElement>('input[name="website"]')!;
		expect(input.tabIndex).toBe(-1);
		expect(input.autocomplete).toBe("off");
		expect(input.required).toBe(false);
		expect(input.closest('[aria-hidden="true"]')).not.toBeNull();
		expect(input.closest(".ca-sform__trap")).not.toBeNull();
		expect(new FormData(input.form!).get("website")).toBe("");
	});

	it("escapes the field name", () => {
		expect(formHoneypot('a"b')).toContain('name="a&quot;b"');
	});
});
