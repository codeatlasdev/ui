import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import Image from "./Image.svelte";

const base = { src: "/hero.png", alt: "Dashboard", width: 400, height: 200 };

afterEach(() => {
	vi.restoreAllMocks();
	for (const l of document.head.querySelectorAll('link[rel="preload"][as="image"]')) l.remove();
});

describe("Image", () => {
	it("reserves the aspect ratio and loads lazily by default", async () => {
		const screen = await render(Image, base);
		const img = q<HTMLImageElement>(screen.container, "img");
		expect(img.getAttribute("width")).toBe("400");
		expect(img.getAttribute("height")).toBe("200");
		expect(img.loading).toBe("lazy");
		expect(img.decoding).toBe("async");
		expect(img.getAttribute("fetchpriority")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("keeps the width/height ratio when max-width shrinks the box", async () => {
		const screen = await render(Image, {
			...base,
			src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
			style: "width:100px",
		});
		const img = q<HTMLImageElement>(screen.container, "img");
		expect(getComputedStyle(img).height).toBe("50px");
	});

	it("priority loads eagerly with high fetch priority and preloads in <head>", async () => {
		const screen = await render(Image, {
			...base,
			priority: true,
			srcset: "/hero-400.png 400w, /hero-800.png 800w",
			sizes: "100vw",
		});
		const img = q<HTMLImageElement>(screen.container, "img");
		expect(img.loading).toBe("eager");
		expect(img.getAttribute("fetchpriority")).toBe("high");
		const link = document.head.querySelector('link[rel="preload"][as="image"]');
		expect(link?.getAttribute("href")).toBe("/hero.png");
		expect(link?.getAttribute("imagesrcset")).toBe("/hero-400.png 400w, /hero-800.png 800w");
		expect(link?.getAttribute("imagesizes")).toBe("100vw");
	});

	it("an explicit loading wins over the priority default", async () => {
		const screen = await render(Image, { ...base, priority: true, loading: "lazy" });
		expect(q<HTMLImageElement>(screen.container, "img").loading).toBe("lazy");
	});

	it("decorative renders an empty alt, hidden from assistive tech, without warning", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const screen = await render(Image, { ...base, alt: "", decorative: true });
		const img = q<HTMLImageElement>(screen.container, "img");
		expect(img.getAttribute("alt")).toBe("");
		expect(img.getAttribute("aria-hidden")).toBe("true");
		expect(warn).not.toHaveBeenCalled();
	});

	it('warns in dev for alt="" without decorative, and for missing dimensions', async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Image, { ...base, alt: "" });
		expect(
			warn.mock.calls.some(
				(c) => String(c[0]).includes('alt=""') && String(c[0]).includes("decorative")
			)
		).toBe(true);
		warn.mockClear();
		await render(Image, { src: "/x.png", alt: "x" } as never);
		expect(warn.mock.calls.some((c) => String(c[0]).includes("width and height"))).toBe(true);
	});

	it("does not warn for a well-formed image", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Image, base);
		expect(warn).not.toHaveBeenCalled();
	});
});

/** A real 400x200 PNG as a data URL, so a lazy image can load without the network. */
function pngUrl(w = 400, h = 200): string {
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	return c.toDataURL("image/png");
}

describe("Image formats (#1148)", () => {
	it("renders avif then webp sources with 320, 640 and 960", async () => {
		const screen = await render(Image, {
			...base,
			src: "/img/hero.jpg",
			formats: ["avif", "webp"],
			sizes: "100vw",
		});
		const sources = [...screen.container.querySelectorAll("picture > source")];
		expect(sources.map((s) => s.getAttribute("type"))).toEqual(["image/avif", "image/webp"]);
		expect(sources[0].getAttribute("srcset")).toBe(
			"/img/hero-320.avif 320w, /img/hero-640.avif 640w, /img/hero-960.avif 960w"
		);
		expect(sources[1].getAttribute("srcset")).toBe(
			"/img/hero-320.webp 320w, /img/hero-640.webp 640w, /img/hero-960.webp 960w"
		);
		expect(sources[0].getAttribute("sizes")).toBe("100vw");
		const img = q<HTMLImageElement>(screen.container, "picture > img");
		expect(img.getAttribute("srcset")).toBe(
			"/img/hero-320.jpg 320w, /img/hero-640.jpg 640w, /img/hero-960.jpg 960w"
		);
		expect(img.getAttribute("src")).toBe("/img/hero.jpg");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("takes custom widths and a custom url builder", async () => {
		const screen = await render(Image, {
			...base,
			formats: ["webp"],
			widths: [200, 400],
			variant: (src: string, w: number, f?: string) => `${src}?w=${w}&f=${f ?? "orig"}`,
		});
		expect(screen.container.querySelector("source")?.getAttribute("srcset")).toBe(
			"/hero.png?w=200&f=webp 200w, /hero.png?w=400&f=webp 400w"
		);
		expect(q<HTMLImageElement>(screen.container, "img").getAttribute("srcset")).toBe(
			"/hero.png?w=200&f=orig 200w, /hero.png?w=400&f=orig 400w"
		);
	});

	it("an explicit srcset stays on the img while the sources are generated", async () => {
		const screen = await render(Image, { ...base, formats: ["avif"], srcset: "/x-1.png 1w" });
		expect(q<HTMLImageElement>(screen.container, "img").getAttribute("srcset")).toBe("/x-1.png 1w");
		expect(screen.container.querySelector("source")?.getAttribute("srcset")).toContain(
			"/hero-320.avif 320w"
		);
	});

	it("widths alone put the generated srcset on a plain img", async () => {
		const screen = await render(Image, { ...base, widths: [320, 640] });
		expect(screen.container.querySelector("picture")).toBeNull();
		expect(q<HTMLImageElement>(screen.container, "img").getAttribute("srcset")).toBe(
			"/hero-320.png 320w, /hero-640.png 640w"
		);
	});

	it("without formats or widths nothing changes", async () => {
		const screen = await render(Image, base);
		expect(screen.container.querySelector("picture")).toBeNull();
		expect(q<HTMLImageElement>(screen.container, "img").getAttribute("srcset")).toBeNull();
	});

	it("priority preloads the first format with its type", async () => {
		await render(Image, { ...base, priority: true, formats: ["avif", "webp"] });
		const link = document.head.querySelector('link[rel="preload"][as="image"]');
		expect(link?.getAttribute("type")).toBe("image/avif");
		expect(link?.getAttribute("imagesrcset")).toContain("/hero-320.avif 320w");
	});
});

describe("Image placeholder (#1148)", () => {
	// Decodes to nothing: the load never happens, so the placeholder state holds for the whole test.
	const broken = "data:image/png;base64,AAAA";

	it("reserves the ratio while loading and keeps it once loaded", async () => {
		const wait = await render(Image, {
			...base,
			src: broken,
			placeholder: "rgb(10, 20, 30)",
			style: "width:100px",
		});
		const pending = q<HTMLImageElement>(wait.container, "img");
		expect(pending.getBoundingClientRect().height).toBe(50);
		expect(pending.hasAttribute("data-placeholder")).toBe(true);
		expect(pending.hasAttribute("data-loaded")).toBe(false);
		expect(getComputedStyle(pending).backgroundColor).toBe("rgb(10, 20, 30)");
		expect(await checkA11y(wait.container)).toHaveNoViolations();

		const done = await render(Image, {
			...base,
			src: pngUrl(),
			placeholder: "rgb(10, 20, 30)",
			style: "width:100px",
			loading: "eager",
		});
		const img = q<HTMLImageElement>(done.container, "img");
		await vi.waitFor(() => expect(img.hasAttribute("data-loaded")).toBe(true));
		expect(img.getBoundingClientRect().height).toBe(50);
		expect(getComputedStyle(img).backgroundColor).not.toBe("rgb(10, 20, 30)");
	});

	it("draws an image placeholder as a covering background", async () => {
		const screen = await render(Image, { ...base, src: broken, placeholder: pngUrl(4, 2) });
		const img = q<HTMLImageElement>(screen.container, "img");
		expect(getComputedStyle(img).backgroundImage).toContain("url(");
		expect(getComputedStyle(img).backgroundSize).toBe("cover");
	});

	it("an image that is already complete starts loaded", async () => {
		const screen = await render(Image, {
			...base,
			src: pngUrl(),
			placeholder: "#ccc",
			loading: "eager",
		});
		const img = q<HTMLImageElement>(screen.container, "img");
		await vi.waitFor(() => expect(img.hasAttribute("data-loaded")).toBe(true));
	});

	it("without a placeholder there is no attribute", async () => {
		const screen = await render(Image, base);
		expect(q<HTMLImageElement>(screen.container, "img").hasAttribute("data-placeholder")).toBe(
			false
		);
	});
});
