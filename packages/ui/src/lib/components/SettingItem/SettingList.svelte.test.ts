import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { resetMedia, touchScreen } from "../../../../tests/media";
import { touchTarget } from "../../../../tests/touch-target";
import Harness from "./SettingList.test.svelte";

afterEach(resetMedia);

const rowsOf = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(".ca-setting-item")];

describe("SettingGroup rows (#1133)", () => {
	it("onclick row is a button, href row a link, both with a chevron", async () => {
		const onopen = vi.fn();
		const screen = await render(Harness, { onopen });
		await screen.getByRole("button", { name: "Account" }).click();
		expect(onopen).toHaveBeenCalledWith("Account");
		const link = screen.getByRole("link", { name: "Help center" });
		expect(link.element().getAttribute("href")).toBe("#help");
		expect(rowsOf(screen.container)).toHaveLength(4);
		for (const row of rowsOf(screen.container)) {
			const chevron = q(row, ".ca-setting-item__chevron");
			expect(chevron.getAttribute("aria-hidden")).toBe("true");
		}
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the whole row is the target, 44px tall", async () => {
		const onopen = vi.fn();
		const screen = await render(Harness, { onopen });
		expect(rowsOf(screen.container)).toHaveLength(4);
		for (const row of rowsOf(screen.container)) {
			const box = row.getBoundingClientRect();
			expect(box.height).toBeGreaterThanOrEqual(touchTarget());
			// Just inside each edge, away from the label: the tap still belongs to the row.
			for (const x of [box.left + 2, box.right - 2]) {
				const hit = document.elementFromPoint(x, box.top + box.height / 2);
				expect(hit?.closest(".ca-setting-item")).toBe(row);
			}
		}
	});

	it("separator starts after the icon, none above the first row", async () => {
		const screen = await render(Harness, { icons: true });
		const rows = rowsOf(screen.container);
		expect(rows).toHaveLength(4);
		const rules = rows.map((r) => r.querySelector<HTMLElement>(".ca-setting-item__rule"));
		expect(getComputedStyle(rules[0] as HTMLElement).display).toBe("none");
		expect(getComputedStyle(rules[1] as HTMLElement).display).toBe("block");
		const text = q(rows[1], ".ca-setting-item__text").getBoundingClientRect().left;
		const rule = rules[1]?.getBoundingClientRect();
		expect(rule).toBeDefined();
		expect(Math.abs((rule?.left ?? -99) - text)).toBeLessThanOrEqual(1);
		// A row without an icon (the last one) starts its separator at the row's own text.
		const last = rows[3];
		const lastRule = q(last, ".ca-setting-item__rule").getBoundingClientRect();
		expect(
			Math.abs(lastRule.left - q(last, ".ca-setting-item__text").getBoundingClientRect().left)
		).toBeLessThanOrEqual(1);
	});

	it("pressed fill only on a coarse pointer", async () => {
		// Hover first (a mouse over the row), then press: what the press adds is the pressed state.
		const fills = async (screen: Awaited<ReturnType<typeof render>>) => {
			const row = q(screen.container, ".ca-setting-item");
			const box = row.getBoundingClientRect();
			const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
			await cdp().send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
			const hovered = getComputedStyle(row).backgroundColor;
			await cdp().send("Input.dispatchMouseEvent", {
				type: "mousePressed",
				...at,
				button: "left",
				clickCount: 1,
			});
			const pressed = getComputedStyle(row).backgroundColor;
			await cdp().send("Input.dispatchMouseEvent", {
				type: "mouseReleased",
				...at,
				button: "left",
				clickCount: 1,
			});
			return { hovered, pressed };
		};
		const clear = ["rgba(0, 0, 0, 0)", "transparent"];
		const fine = await render(Harness, { mode: "flat" });
		expect(matchMedia("(pointer: coarse)").matches).toBe(false);
		const mouse = await fills(fine);
		expect(mouse.pressed).toBe(mouse.hovered);
		fine.unmount();
		await touchScreen();
		const coarse = await render(Harness, { mode: "flat" });
		expect(matchMedia("(pointer: coarse)").matches).toBe(true);
		const finger = await fills(coarse);
		expect(clear).not.toContain(finger.pressed);
		expect(finger.pressed).not.toBe(finger.hovered);
	});
});

describe("List skeletons (#1133)", () => {
	for (const description of [false, true]) {
		it(`match the loaded height, description ${description}`, async () => {
			const loaded = await render(Harness, { mode: "flat", description });
			const loadedHeight = q(loaded.container, "[data-testid=flat]").getBoundingClientRect().height;
			loaded.unmount();
			const flat = await render(Harness, { mode: "skeleton", description });
			const skeletonHeight = flat.container.firstElementChild?.getBoundingClientRect().height ?? 0;
			flat.unmount();
			expect(Math.abs(skeletonHeight - loadedHeight)).toBeLessThanOrEqual(4);

			const group = await render(Harness, { mode: "group", description });
			const groupHeight = q(group.container, ".ca-setting-group").getBoundingClientRect().height;
			group.unmount();
			const card = await render(Harness, { mode: "card-skeleton", description });
			const cardHeight = card.container.firstElementChild?.getBoundingClientRect().height ?? 0;
			// The group holds one more row (the link) than the three-row skeleton: compare per row.
			expect(Math.abs(cardHeight / 3 - groupHeight / 4)).toBeLessThanOrEqual(4);
			expect(await checkA11y(card.container)).toHaveNoViolations();
		});
	}

	it("a skeleton is busy, never a control", async () => {
		const screen = await render(Harness, { mode: "skeleton" });
		expect(screen.container.querySelector("button, a")).toBeNull();
		expect(screen.container.querySelectorAll("[aria-busy=true]").length).toBeGreaterThan(0);
	});
});
