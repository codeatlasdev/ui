import { describe, expect, it } from "bun:test";
import type { ComponentProps } from "svelte";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ProductCard from "./ProductCard.svelte";

const image = { src: "/t.jpg", width: 640, height: 640 };

describe("ProductCard picture and price (#2325)", () => {
	it("hands the responsive sources and priority to the picture", () => {
		const { container } = render(ProductCard, {
			title: "Table",
			priceCents: 1000,
			image: { ...image, widths: [320, 640], sizes: "50vw", priority: true, formats: ["avif"] },
		});
		const img = container.querySelector("img");
		expect(img?.getAttribute("srcset")).toBe("/t-320.jpg 320w, /t-640.jpg 640w");
		expect(img?.getAttribute("sizes")).toBe("50vw");
		expect(img?.getAttribute("loading")).toBe("eager");
		expect(img?.getAttribute("fetchpriority")).toBe("high");
		expect(container.querySelector("source")?.getAttribute("type")).toBe("image/avif");
	});

	it("shows priceText in place of any amount", async () => {
		const { container } = render(ProductCard, {
			title: "Table",
			priceText: "Price on request",
			compareAtCents: 5000,
			from: true,
		});
		expect(container.querySelector(".ca-product-card__price")?.textContent?.trim()).toBe(
			"Price on request"
		);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("types a card with neither price as an error", () => {
		// @ts-expect-error priceCents or priceText is required
		const neither: ComponentProps<typeof ProductCard> = { title: "Table" };
		expect(neither.title).toBe("Table");
	});
});
