import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import Avatar from "./Avatar.svelte";
import AvatarWithName from "./AvatarWithName.test.svelte";

// 1x1 transparent GIF so the image really loads in Chromium
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const root = (c: HTMLElement) => q<HTMLElement>(c, ".ca-avatar");

describe("Avatar", () => {
	it("onerror fires and the string fallback shows", async () => {
		let failed = 0;
		const screen = await render(Avatar, {
			src: "http://127.0.0.1:1/missing.png",
			alt: "Ana Lima",
			onerror: () => failed++,
		});
		await expect.element(screen.getByText("AL")).toBeVisible();
		expect(failed).toBe(1);
		expect(screen.container.querySelector("img")).toBeNull();
	});

	it.each([
		["xs", 20],
		["sm", 28],
		["md", 36],
		["lg", 48],
		["xl", 64],
		[52, 52],
	] as const)("size %s renders at %ipx", async (size, px) => {
		const screen = await render(Avatar, { alt: "Ana Lima", size });
		const box = root(screen.container).getBoundingClientRect();
		expect(box.width).toBe(px);
		expect(box.height).toBe(px);
	});

	it("circle is fully round; rounded uses a smaller radius", async () => {
		const circle = await render(Avatar, { alt: "Ana Lima", size: "xl", shape: "circle" });
		expect(getComputedStyle(root(circle.container)).borderTopLeftRadius).toBe("50%");
		const rounded = await render(Avatar, { alt: "Ana Lima", size: "xl", shape: "rounded" });
		expect(getComputedStyle(root(rounded.container)).borderTopLeftRadius).toBe("14px");
	});
});

describe("Avatar speaking (#668)", () => {
	it("the ring only animates compositor properties", async () => {
		// The ring is a 150 ms entrance: under load it had ended before `render` returned, and an ended CSS animation
		// leaves getAnimations() (#1576). Stretch the motion scale so the real animation is still running when read.
		document.documentElement.style.setProperty("--ca-motion-scale", "400");
		try {
			const screen = await render(Avatar, { alt: "Ana Lima", speaking: true });
			const ring = screen.container.querySelector(".ca-avatar__ring") as HTMLElement;
			const animations = ring.getAnimations();
			expect(animations.length).toBeGreaterThan(0);
			for (const a of animations)
				for (const frame of (a.effect as KeyframeEffect | null)?.getKeyframes() ?? [])
					for (const key of Object.keys(frame))
						expect([
							"offset",
							"easing",
							"composite",
							"computedOffset",
							"opacity",
							"transform",
						]).toContain(key);
		} finally {
			document.documentElement.style.removeProperty("--ca-motion-scale");
		}
	});
});

// Contrast of the palette initials, the neutral tone, the status dots, the speaking ring and the decorative avatar next
// to its name (the DOM layer checks their roles and names without it).
describe("Avatar contrast", () => {
	it("initials, statuses, speaking and decorative pass axe with contrast", async () => {
		const states = [
			{ alt: "Ana Maria Lima" },
			{ alt: "Ana Lima", tone: "neutral" as const },
			{ alt: "Ana Lima", status: "online" as const },
			{ alt: "Ana Lima", status: "busy" as const },
			{ alt: "Ana Lima", speaking: true },
			{ src: PIXEL, alt: "Ana Lima" },
		];
		for (const props of states) {
			const screen = await render(Avatar, props);
			await expect.element(root(screen.container)).toBeVisible();
			expect(await checkA11y(screen.container), JSON.stringify(props)).toHaveNoViolations();
			screen.unmount();
		}
		const named = await render(AvatarWithName, {});
		expect(await checkA11y(named.container)).toHaveNoViolations();
	});
});
