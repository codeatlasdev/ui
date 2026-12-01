import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import EmptyScene, { EMPTY_SCENES } from "./EmptyScene.svelte";
import EmptyState from "./EmptyState.svelte";

const html = document.documentElement;
afterEach(async () => {
	html.classList.remove("dark");
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
});

/** sRGB of any computed CSS colour, by painting it on a canvas pixel. */
function rgba(color: string): [number, number, number, number] {
	const c = document.createElement("canvas");
	c.width = c.height = 1;
	const ctx = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
	ctx.fillStyle = "#000";
	ctx.clearRect(0, 0, 1, 1);
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
	return [r, g, b, a / 255];
}
const lum = ([r, g, b]: number[]) =>
	[r, g, b]
		.map((v) => v / 255)
		.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
		.reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a: number[], b: number[]) => {
	const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};
/** The stroke composited over the surface it sits on. */
function strokeOver(scene: Element, surface: string) {
	const bg = rgba(surface);
	const s = rgba(getComputedStyle(q(scene, ".s")).stroke);
	return ratio(
		s.slice(0, 3).map((v, i) => v * s[3] + bg[i] * (1 - s[3])),
		bg
	);
}

describe("EmptyScene (#1060)", () => {
	it("there are at least eight scenes, each drawn with something", () => {
		expect(EMPTY_SCENES.length).toBeGreaterThanOrEqual(8);
	});

	for (const name of EMPTY_SCENES) {
		it(`${name}: decorative, tokens only, under 2 KB, stroke 3:1 in light and dark`, async () => {
			const screen = await render(EmptyScene, { name });
			const svg = q<SVGSVGElement>(screen.container, "svg");
			expect(svg.getAttribute("aria-hidden")).toBe("true");
			expect(svg.getAttribute("role")).toBeNull();
			expect(svg.querySelectorAll("path, rect, circle").length).toBeGreaterThan(2);
			expect(svg.outerHTML.length).toBeLessThanOrEqual(2048);
			expect(svg.outerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|oklch\(|<image|href=/i);
			for (const scheme of ["light", "dark"] as const) {
				html.classList.toggle("dark", scheme === "dark");
				const surface = getComputedStyle(html).getPropertyValue("--ca-surface-raised");
				expect(strokeOver(svg, surface), `${name} ${scheme}`).toBeGreaterThanOrEqual(3);
			}
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("a label makes it a named image", async () => {
		const screen = await render(EmptyScene, { name: "search", label: "Magnifying glass" });
		await expect.element(screen.getByRole("img", { name: "Magnifying glass" })).toBeVisible();
		expect(q(screen.container, "svg").hasAttribute("aria-hidden")).toBe(false);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("floats the accent in one slow transform loop", async () => {
		const screen = await render(EmptyScene, { name: "list" });
		const [a] = q(screen.container, ".float").getAnimations();
		expect(a).toBeDefined();
		const t = a.effect?.getComputedTiming();
		expect(t?.iterations).toBe(Number.POSITIVE_INFINITY);
		expect(Number(t?.duration)).toBeLessThanOrEqual(6000);
		const frames = (a.effect as KeyframeEffect).getKeyframes();
		expect(frames.some((f) => "transform" in f)).toBe(true);
	});

	it("`still` removes the movement", async () => {
		const screen = await render(EmptyScene, { name: "list", still: true });
		expect(q(screen.container, ".float").getAnimations()).toHaveLength(0);
	});

	it("reduced motion removes the movement", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		const screen = await render(EmptyScene, { name: "chart" });
		expect(q(screen.container, ".float").getAnimations()).toHaveLength(0);
	});
});

describe("EmptyState scene (#1060)", () => {
	const width = (c: HTMLElement) => q(c, ".ca-empty__scene").getBoundingClientRect().width;

	it("a scene replaces the icon and stays out of the accessibility tree", async () => {
		const screen = await render(EmptyState, { title: "No results", scene: "search" });
		expect(screen.container.querySelector(".ca-empty__icon")).toBeNull();
		expect(q(screen.container, "svg").getAttribute("aria-hidden")).toBe("true");
		await expect.element(screen.getByRole("status", { name: "No results" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("sceneLabel names the drawing", async () => {
		const screen = await render(EmptyState, {
			title: "No results",
			scene: "search",
			sceneLabel: "Nothing found",
		});
		await expect.element(screen.getByRole("img", { name: "Nothing found" })).toBeVisible();
	});

	it("sm, md and lg are 64, 120 and 180px in a wide slot", async () => {
		const sizes: number[] = [];
		for (const sceneSize of ["sm", "md", "lg"] as const) {
			const screen = await render(EmptyState, { title: "T", scene: "list", sceneSize });
			sizes.push(Math.round(width(screen.container)));
			screen.unmount();
		}
		expect(sizes).toEqual([64, 120, 180]);
	});

	it("a slot under 600px drops one step", async () => {
		const screen = await render(EmptyState, { title: "T", scene: "list", sceneSize: "lg" });
		const root = q(screen.container, ".ca-empty");
		root.style.width = "360px";
		expect(Math.round(width(screen.container))).toBe(120);
		root.style.width = "";
	});

	it("--ca-empty-scene-size overrides the step", async () => {
		const screen = await render(EmptyState, { title: "T", scene: "list" });
		q(screen.container, ".ca-empty").style.setProperty("--ca-empty-scene-size", "100px");
		expect(Math.round(width(screen.container))).toBe(100);
	});

	it("art is your own drawing, and wins over scene", async () => {
		const art = createRawSnippet(() => ({
			render: () => `<svg data-mine="" viewBox="0 0 1 1"></svg>`,
		}));
		const screen = await render(EmptyState, { title: "T", scene: "list", art });
		expect(screen.container.querySelector("[data-mine]")).not.toBeNull();
		expect(screen.container.querySelector(".ca-empty-scene")).toBeNull();
	});

	it("a scene snippet is rendered in the slot", async () => {
		const scene = createRawSnippet(() => ({
			render: () => `<svg data-mine="" viewBox="0 0 1 1"></svg>`,
		}));
		const screen = await render(EmptyState, { title: "T", scene });
		expect(q(screen.container, ".ca-empty__scene [data-mine]")).toBeDefined();
	});

	it("without a scene it is the icon, as before; a row keeps its icon", async () => {
		const plain = await render(EmptyState, { title: "T" });
		expect(plain.container.querySelector(".ca-empty__scene")).toBeNull();
		const row = await render(EmptyState, { title: "T", size: "row", scene: "list" });
		expect(row.container.querySelector(".ca-empty__scene")).toBeNull();
	});
});
