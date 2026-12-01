import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Button from "./Button.svelte";

const label = (text: string) => createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

describe("Button tone=neutral (#357)", () => {
	const rgb = (el: Element, prop: "color" | "borderTopColor") => getComputedStyle(el)[prop];

	it("outlined: label and border are neutral, not the brand colour", async () => {
		const brand = await render(Button, { children: label("A"), variant: "outlined" });
		const neutral = await render(Button, {
			children: label("B"),
			variant: "outlined",
			tone: "neutral",
		});
		const b = brand.container.querySelector("button") as HTMLElement;
		const n = neutral.container.querySelector("button") as HTMLElement;
		expect(rgb(n, "color")).not.toBe(rgb(b, "color"));
		expect(rgb(n, "borderTopColor")).not.toBe(rgb(b, "borderTopColor"));
		expect(n.classList.contains("ca-btn--neutral")).toBe(true);
		expect(await checkA11y(neutral.container)).toHaveNoViolations();
	});

	it("ghost: label is the secondary text and hover goes to the primary text", async () => {
		const screen = await render(Button, {
			children: label("Snooze"),
			variant: "ghost",
			tone: "neutral",
			size: "sm",
		});
		const btn = screen.getByRole("button");
		const el = btn.element();
		const secondary = getComputedStyle(document.documentElement).getPropertyValue(
			"--ca-text-secondary"
		);
		expect(secondary).not.toBe("");
		const probe = document.createElement("span");
		probe.style.color = "var(--ca-text-secondary)";
		document.body.append(probe);
		await btn.unhover();
		await expect.poll(() => rgb(el, "color")).toBe(getComputedStyle(probe).color);
		probe.style.color = "var(--ca-text-primary)";
		await btn.hover();
		await expect.poll(() => rgb(el, "color")).toBe(getComputedStyle(probe).color);
		probe.remove();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("keeps sizes, loading and disabled the same as the brand tone", async () => {
		const loading = await render(Button, {
			children: label("Save"),
			variant: "outlined",
			tone: "neutral",
			loading: true,
		});
		expect(loading.container.querySelector("button")?.getAttribute("aria-busy")).toBe("true");
		const off = await render(Button, {
			children: label("Off"),
			variant: "outlined",
			tone: "neutral",
			disabled: true,
		});
		const probe = document.createElement("span");
		probe.style.color = "var(--ca-text-disabled)";
		document.body.append(probe);
		expect(rgb(off.container.querySelector("button") as HTMLElement, "color")).toBe(
			getComputedStyle(probe).color
		);
		probe.remove();
		expect(await checkA11y(off.container)).toHaveNoViolations();
	});
});

// #708: the disabled look is token-driven; the AA contrast look stays the default.
describe("configurable disabled look (#708)", () => {
	const css = (el: Element, prop: string) => getComputedStyle(el).getPropertyValue(prop);
	const probe = (c: string) => {
		const p = document.createElement("i");
		p.style.color = c;
		document.body.append(p);
		const out = getComputedStyle(p).color;
		p.remove();
		return out;
	};

	it("defaults: the contrast label, the default outline, no dimming", async () => {
		const screen = await render(Button, {
			children: label("Off"),
			variant: "outlined",
			tone: "neutral",
			disabled: true,
		});
		const btn = screen.container.querySelector("button") as HTMLElement;
		expect(css(btn, "color")).toBe(probe("var(--ca-text-disabled)"));
		expect(css(btn, "border-top-color")).toBe(probe("var(--ca-outline-default)"));
		expect(css(btn, "opacity")).toBe("1");
	});

	it("the four tokens reproduce a dimmed disabled button with no .ca-btn selector", async () => {
		const screen = await render(Button, {
			children: label("Off"),
			variant: "outlined",
			tone: "neutral",
			disabled: true,
		});
		const btn = screen.container.querySelector("button") as HTMLElement;
		const enabled = await render(Button, {
			children: label("On"),
			variant: "outlined",
			tone: "neutral",
		});
		const on = enabled.container.querySelector("button") as HTMLElement;
		btn.style.setProperty("--ca-btn-disabled-color", css(on, "color"));
		btn.style.setProperty("--ca-btn-disabled-border-color", css(on, "border-top-color"));
		btn.style.setProperty("--ca-btn-disabled-border-width", "2px");
		btn.style.setProperty("--ca-btn-disabled-opacity", "0.5");
		// The button transitions colour, border and opacity (150 ms): read the end state, not the first frame.
		await settled();
		expect(css(btn, "color")).toBe(css(on, "color"));
		expect(css(btn, "border-top-color")).toBe(css(on, "border-top-color"));
		expect(css(btn, "border-top-width")).toBe("2px");
		expect(css(btn, "opacity")).toBe("0.5");
	});
});

describe("Button per-size gap (#697)", () => {
	it("--ca-btn-<size>-gap wins over --ca-btn-gap for that size only", async () => {
		const sm = await render(Button, { children: label("Sm"), size: "sm" });
		const md = await render(Button, { children: label("Md"), size: "md" });
		const smBtn = sm.container.querySelector("button") as HTMLElement;
		const mdBtn = md.container.querySelector("button") as HTMLElement;
		for (const b of [smBtn, mdBtn]) {
			b.style.setProperty("--ca-btn-gap", "8px");
			b.style.setProperty("--ca-btn-sm-gap", "6px");
		}
		expect(getComputedStyle(smBtn).columnGap).toBe("6px");
		expect(getComputedStyle(mdBtn).columnGap).toBe("8px");
	});
});

describe('Button align="start" (#811)', () => {
	it("pins a lone label to the inline start of a full-width button", async () => {
		const screen = await render(Button, {
			children: label("Add node"),
			fullWidth: true,
			align: "start",
		});
		const btn = screen.container.querySelector(".ca-btn") as HTMLElement;
		btn.parentElement?.style.setProperty("inline-size", "320px");
		const text = btn.querySelector("span") as HTMLElement;
		const pad = Number.parseFloat(getComputedStyle(btn).paddingInlineStart);
		const border = Number.parseFloat(getComputedStyle(btn).borderInlineStartWidth);
		expect(text.getBoundingClientRect().left - btn.getBoundingClientRect().left).toBeCloseTo(
			pad + border,
			0
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

// Contrast of the states the DOM layer checks without it: the default filled button, loading, a submit button.
describe("Button contrast", () => {
	it("filled, loading and submit buttons pass axe with contrast", async () => {
		for (const props of [{}, { loading: true }, { type: "submit" as const }]) {
			const screen = await render(Button, { children: label("Save"), ...props });
			await expect.element(screen.getByRole("button", { name: "Save" })).toBeVisible();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			screen.unmount();
		}
	});
});
