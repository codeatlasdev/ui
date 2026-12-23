import { describe, expect, it } from "bun:test";
import { q } from "../../../../tests/_helpers/dom";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { componentTokens } from "../../theme/components.ts";
import Avatar from "./Avatar.svelte";
import AvatarIcon from "./AvatarIcon.test.svelte";
import AvatarWithName from "./AvatarWithName.test.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769). happy-dom loads no images: a load failure is the `error`
// event dispatched on the <img>, which is what the component listens to. Pixel sizes, radii and the ring animation
// are checked by hand in a browser.
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const root = (c: HTMLElement) => q<HTMLElement>(c, ".ca-avatar");
const fail = (c: HTMLElement) => q(c, "img").dispatchEvent(new Event("error"));

describe("Avatar", () => {
	it("falls back to two initials from first and last word of alt", async () => {
		const screen = render(Avatar, { alt: "Ana Maria Lima" });
		expect(screen.getByText("AL")).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("single-word alt yields the first two letters, uppercased", () => {
		expect(render(Avatar, { alt: "ana" }).getByText("AN")).toBeTruthy();
	});

	it("explicit fallback overrides initials derived from alt", () => {
		const screen = render(Avatar, { alt: "Ana Lima", fallback: "Zed Quux" });
		expect(screen.getByText("ZQ")).toBeTruthy();
		expect(() => screen.getByText("AL")).toThrow();
	});

	it("empty alt without fallback shows '?'", () => {
		expect(render(Avatar, {}).getByText("?")).toBeTruthy();
	});

	it("renders the image with alt text", async () => {
		const screen = render(Avatar, { src: PIXEL, alt: "Ana Lima" });
		const img = screen.getByRole("img", { name: "Ana Lima" });
		expect(img.getAttribute("src")).toBe(PIXEL);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("keeps initials when the image fails to load", async () => {
		const screen = render(Avatar, { src: "http://127.0.0.1:1/missing.png", alt: "Ana Lima" });
		fail(screen.container);
		await screen.rerender({});
		expect(screen.getByText("AL")).toBeTruthy();
		expect(screen.container.querySelector("img")).toBeNull();
	});

	it("renders a real <img> with loading, referrerpolicy and crossorigin (no probe)", () => {
		const screen = render(Avatar, {
			src: PIXEL,
			alt: "Ana Lima",
			loading: "lazy",
			referrerpolicy: "no-referrer",
			crossorigin: "anonymous",
		});
		const img = screen.container.querySelector<HTMLImageElement>("img.ca-avatar__img");
		expect(img?.getAttribute("loading")).toBe("lazy");
		expect(img?.getAttribute("referrerpolicy")).toBe("no-referrer");
		expect(img?.getAttribute("crossorigin")).toBe("anonymous");
	});

	it("does not fetch src through a detached Image()", () => {
		const created: HTMLImageElement[] = [];
		const Native = window.Image;
		window.Image = class extends Native {
			constructor(w?: number, h?: number) {
				super(w, h);
				created.push(this);
			}
		} as typeof Image;
		try {
			render(Avatar, { src: PIXEL, alt: "Ana Lima" });
		} finally {
			window.Image = Native;
		}
		expect(created).toHaveLength(0);
	});

	it("onerror fires and the string fallback shows", async () => {
		let failed = 0;
		const screen = render(Avatar, {
			src: "http://127.0.0.1:1/missing.png",
			alt: "Ana Lima",
			onerror: () => failed++,
		});
		fail(screen.container);
		await screen.rerender({});
		expect(screen.getByText("AL")).toBeTruthy();
		expect(failed).toBe(1);
		expect(screen.container.querySelector("img")).toBeNull();
	});

	it("renders a Snippet fallback (icon) instead of initials", async () => {
		const screen = render(AvatarIcon, { src: "http://127.0.0.1:1/missing.png", alt: "Familia" });
		fail(screen.container);
		await screen.rerender({});
		expect(q(screen.container, '[data-testid="fallback-icon"]')).toBeTruthy();
		expect(screen.container.querySelector(".ca-avatar__fallback")?.textContent).not.toContain("FA");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it.each([
		["xs", 20],
		["sm", 28],
		["md", 36],
		["lg", 48],
		["xl", 64],
		[52, 52],
	] as const)("size %s sets a %ipx box", (size, px) => {
		const screen = render(Avatar, { alt: "Ana Lima", size });
		expect(root(screen.container).style.getPropertyValue("--av-size")).toBe(`${px}px`);
	});

	it("circle is fully round; rounded uses a smaller radius", () => {
		const circle = render(Avatar, { alt: "Ana Lima", size: "xl", shape: "circle" });
		expect(root(circle.container).style.getPropertyValue("--av-radius")).toBe("50%");
		const rounded = render(Avatar, { alt: "Ana Lima", size: "xl", shape: "rounded" });
		expect(root(rounded.container).style.getPropertyValue("--av-radius")).toBe("14px");
	});

	it("derives the same colour for the same name", () => {
		const a = render(Avatar, { alt: "Ana Lima" });
		const b = render(Avatar, { alt: "Ana Lima" });
		const hue = root(a.container).style.getPropertyValue("--av-pal-bg");
		expect(hue).toContain("oklch");
		expect(root(b.container).style.getPropertyValue("--av-pal-bg")).toBe(hue);
	});

	it.each([
		["online", "Online"],
		["offline", "Offline"],
		["busy", "Busy"],
		["away", "Away"],
	] as const)("status %s is exposed as a labelled image", async (status, name) => {
		const screen = render(Avatar, { alt: "Ana Lima", status });
		expect(screen.getByRole("img", { name })).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders no status indicator when status is omitted", () => {
		expect(
			render(Avatar, { alt: "Ana Lima" }).container.querySelector(".ca-avatar__status")
		).toBeNull();
	});
});

describe("Avatar tone", () => {
	const style = (tone?: "neutral" | "palette") =>
		root(render(Avatar, { alt: "Ana Lima", tone }).container).getAttribute("style") ?? "";

	it("leaves the hue to the theme unless the call names one", () => {
		expect(style()).not.toContain("--av-bg:");
		expect(style()).toContain("--av-pal-bg:");
		expect(style("palette")).toContain("--av-bg:");
	});

	it("has one theme key for the palette", () => {
		expect(componentTokens({ avatar: { tone: "palette" } })).toEqual({
			"--ca-avatar-palette": "100%",
		});
	});
});

describe("Avatar decorative", () => {
	it("hides the avatar from assistive tech: no name, no image, no status role", () => {
		const screen = render(Avatar, { src: PIXEL, alt: "Ada Lovelace", decorative: true });
		expect(root(screen.container).getAttribute("aria-hidden")).toBe("true");
		expect(
			screen.container.querySelector<HTMLImageElement>("img.ca-avatar__img")?.getAttribute("alt")
		).toBe("");
		expect(screen.getAllByRole("img", { name: "Ada Lovelace" })).toHaveLength(0);
	});

	it("keeps the initials derived from alt and drops the status dot's role and name", async () => {
		const screen = render(Avatar, { alt: "Ada Lovelace", decorative: true, status: "online" });
		expect(screen.getByText("AL")).toBeTruthy();
		const dot = screen.container.querySelector(".ca-avatar__status");
		expect(dot?.getAttribute("role")).toBeNull();
		expect(dot?.getAttribute("aria-label")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a non-decorative avatar is unchanged (no aria-hidden on the root)", () => {
		expect(
			root(render(Avatar, { alt: "Ada Lovelace" }).container).getAttribute("aria-hidden")
		).toBeNull();
	});

	it("has no axe violations next to the visible name", async () => {
		const screen = render(AvatarWithName, {});
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		expect(screen.getAllByRole("img")).toHaveLength(0);
	});
});

describe("Avatar speaking (#668)", () => {
	it("draws a named ring only while speaking and passes axe", async () => {
		const screen = render(Avatar, { alt: "Ana Lima", speaking: true });
		expect(screen.getByRole("img", { name: "Speaking" })).toBeTruthy();
		expect(root(screen.container).hasAttribute("data-speaking")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("has no ring when not speaking", () => {
		const screen = render(Avatar, { alt: "Ana Lima", speaking: false });
		expect(screen.container.querySelector(".ca-avatar__ring")).toBeNull();
		expect(root(screen.container).hasAttribute("data-speaking")).toBe(false);
	});

	it("stays out of the accessibility tree when decorative", () => {
		const screen = render(Avatar, { alt: "Ana Lima", speaking: true, decorative: true });
		expect(screen.getAllByRole("img", { name: "Speaking" })).toHaveLength(0);
	});
});
