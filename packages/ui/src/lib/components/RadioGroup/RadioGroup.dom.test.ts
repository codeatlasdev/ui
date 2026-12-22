import { describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RadioGroup from "./RadioGroup.svelte";
import RadioTiles from "./RadioTiles.test.svelte";

const plans = [
	{ value: "free", label: "Free", description: "For side projects." },
	{ value: "pro", label: "Pro" },
];

describe("RadioGroup cards drawn by an item snippet (#2243)", () => {
	it("names each radio by its label and hands the snippet its own item", async () => {
		const { container } = render(RadioTiles);
		const radios = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
		expect(radios.map((r) => r.getAttribute("aria-label"))).toEqual(["Sand", "Night", "Mint"]);
		expect(new Set(radios.map((r) => r.name))).toEqual(new Set(["theme"]));
		expect(radios.map((r) => r.disabled)).toEqual([false, false, true]);
		const drawn = [...container.querySelectorAll<HTMLElement>("[data-swatch]")];
		expect(drawn.map((d) => d.dataset.swatch)).toEqual(["tan", "navy", "teal"]);
		// The description is still announced, though the snippet draws the card.
		const described = radios[0]?.getAttribute("aria-describedby") ?? "";
		expect(container.querySelector(`[id="${described}"]`)?.textContent).toBe("Warm paper");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("tells the snippet which card is selected after a pick", async () => {
		const { container } = render(RadioTiles);
		const text = () => [...container.querySelectorAll("[data-swatch]")].map((d) => d.textContent);
		expect(text()).toEqual(["on", "off", "off"]);
		await click(
			container.querySelector<HTMLInputElement>('input[value="night"]') as HTMLInputElement
		);
		expect(text()).toEqual(["off", "on", "off"]);
	});

	it("takes a minimum width as columns, and keeps the caller's style", () => {
		const { container } = render(RadioTiles);
		const group = container.querySelector<HTMLElement>('[role="radiogroup"]');
		expect(group?.dataset.columns).toBe("fill");
		expect(group?.getAttribute("style")).toContain("--ca-radio-card-min: min(100%, 5rem)");
		expect(group?.getAttribute("style")).toContain("margin: 0");
	});

	it("keeps a text card named by its own visible label", async () => {
		const { container } = render(RadioGroup, {
			items: plans,
			variant: "cards",
			columns: 2,
			"aria-label": "Plan",
		});
		expect(container.querySelector("input")?.hasAttribute("aria-label")).toBe(false);
		expect(container.querySelector<HTMLElement>('[role="radiogroup"]')?.dataset.columns).toBe("2");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
