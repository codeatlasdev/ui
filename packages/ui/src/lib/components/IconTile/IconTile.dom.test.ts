import { describe, expect, it } from "bun:test";
import { Truck } from "@lucide/svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { catTones } from "../../theme/cat-tones.ts";
import IconTile from "./IconTile.svelte";

const tile = (props: object) => {
	const { container } = render(IconTile, { icon: Truck, ...props });
	return { container, el: container.querySelector(".ca-icon-tile") as HTMLElement };
};

describe("IconTile", () => {
	it("wears the colour of its kind and is silent beside its text", async () => {
		const tones = catTones(["pix", "card", "boleto"]);
		const { container, el } = tile({ tone: tones.card });
		expect(el.dataset.tone).toBe("cat-2");
		expect(el.getAttribute("aria-hidden")).toBe("true");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("is an image with a name when it stands alone", async () => {
		const { container, el } = tile({ label: "Shipping", tone: "neutral" });
		expect(el.getAttribute("role")).toBe("img");
		expect(el.getAttribute("aria-label")).toBe("Shipping");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("catTones", () => {
	it("keeps a kind's colour when kinds are added at the end, and starts over after eight", () => {
		const nine = catTones(["a", "b", "c", "d", "e", "f", "g", "h", "i"]);
		expect(nine).toMatchObject(catTones(["a", "b", "c"]));
		expect(nine.i).toBe("cat-1");
	});
});
