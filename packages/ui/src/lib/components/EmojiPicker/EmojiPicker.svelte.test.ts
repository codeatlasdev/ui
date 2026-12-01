import { beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { emojiData } from "../../emoji/emoji.js";
import ButtonHarness from "./EmojiButton.test.svelte";
import Harness from "./EmojiPicker.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const settle = async () => {
	for (let i = 0; i < 3; i++) await frame();
};
const cells = (c: Element) => Array.from(c.querySelectorAll<HTMLElement>(".ca-emoji__btn"));
const cell = (c: Element, i: number) => c.querySelector<HTMLElement>(`[data-i="${i}"]`);
const grid = (c: Element) => c.querySelector(".ca-emoji__grid") as HTMLElement;
const ready = (c: Element) =>
	expect.poll(() => cells(c).length > 0, { timeout: 30_000 }).toBe(true);
const active = () => (document.activeElement as HTMLElement | null)?.dataset.i;
const search = (c: Element) =>
	c.querySelector<HTMLInputElement>(".ca-emoji__input") as HTMLInputElement;
const heading = (c: Element) => c.querySelector(".ca-emoji__head--pinned")?.textContent;

beforeEach(() => {
	localStorage.clear();
});

describe("EmojiPicker view (#669)", () => {
	it("renders only the rows in view", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		const n = cells(screen.container).length;
		expect(n).toBeGreaterThan(20);
		expect(n).toBeLessThan(160);
		expect(grid(screen.container).getAttribute("aria-rowcount")).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("names each emoji in its locale", async () => {
		const screen = await render(Harness, { props: { locale: "pt-BR" } });
		await ready(screen.container);
		expect(cell(screen.container, 0)?.getAttribute("aria-label")).toBe("rosto risonho");
		expect(screen.container.querySelector(".ca-emoji__head--pinned")?.textContent).toBe(
			"smileys e emoções"
		);
	});

	it("is not busy once the data arrived", async () => {
		const screen = await render(Harness, { props: { locale: "pt-BR" } });
		await ready(screen.container);
		expect(screen.container.querySelector(".ca-emoji__note")).toBeNull();
		expect(screen.container.querySelector("[aria-busy]")).toBeNull();
	});

	it("first screenful in under 100 ms", async () => {
		await emojiData("en");
		const t0 = performance.now();
		const screen = await render(Harness, {});
		await expect.poll(() => cells(screen.container).length > 0, { timeout: 5000 }).toBe(true);
		const took = performance.now() - t0;
		console.info(`emoji picker first screenful: ${took.toFixed(1)} ms`);
		expect(took).toBeLessThan(100);
	});

	it("jumps to a category, header follows", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		await screen.getByRole("button", { name: "flags" }).click();
		await settle();
		expect(heading(screen.container)).toBe("flags");
		expect(grid(screen.container).scrollTop).toBeGreaterThan(1000);
		expect(cells(screen.container).length).toBeLessThan(160);
	});

	it("pins the header of the group in view", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		const g = grid(screen.container);
		g.scrollTop = 2500;
		g.dispatchEvent(new Event("scroll"));
		await settle();
		const first = heading(screen.container);
		expect(first).toBeTruthy();
		g.scrollTop = 9000;
		g.dispatchEvent(new Event("scroll"));
		await settle();
		expect(heading(screen.container)).not.toBe(first);
	});
});

describe("EmojiPicker search (#669)", () => {
	it("finds the heart by coracao in pt-BR", async () => {
		const screen = await render(Harness, { props: { locale: "pt-BR" } });
		await ready(screen.container);
		await userEvent.fill(search(screen.container), "coracao");
		await expect.poll(() => heading(screen.container)).toBe("Search results");
		expect(cells(screen.container).some((b) => b.textContent === "❤️")).toBe(true);
		expect(cell(screen.container, 0)).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("says so when nothing matches", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		await userEvent.fill(search(screen.container), "zzzzqq");
		await expect.element(screen.getByText("No emoji for “zzzzqq”")).toBeVisible();
		expect(cells(screen.container).length).toBe(0);
	});

	it("Enter on the search picks the best", async () => {
		const onpick = vi.fn();
		const screen = await render(Harness, { props: { onpick } });
		await ready(screen.container);
		await userEvent.fill(search(screen.container), "red heart");
		await expect.poll(() => heading(screen.container)).toBe("Search results");
		await userEvent.keyboard("{Enter}");
		expect(onpick).toHaveBeenCalledTimes(1);
		expect(onpick.mock.calls[0][0].emoji).toBe("❤️");
		expect(onpick.mock.calls[0][0].name).toBe("red heart");
	});

	it("hides categories while searching", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		expect(screen.container.querySelector(".ca-emoji__cats")).not.toBeNull();
		await userEvent.fill(search(screen.container), "cat");
		await expect.poll(() => screen.container.querySelector(".ca-emoji__cats")).toBeNull();
	});
});

describe("EmojiPicker keyboard (#669)", () => {
	it("arrows move in two dimensions", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		search(screen.container).focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect.poll(active).toBe("0");
		await userEvent.keyboard("{ArrowRight}");
		await expect.poll(active).toBe("1");
		await userEvent.keyboard("{ArrowDown}");
		await expect.poll(active).toBe("9");
		await userEvent.keyboard("{ArrowLeft}");
		await expect.poll(active).toBe("8");
		await userEvent.keyboard("{ArrowUp}");
		await expect.poll(active).toBe("0");
	});

	it("Home, End and Ctrl+End", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		search(screen.container).focus();
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
		await userEvent.keyboard("{End}");
		await expect.poll(active).toBe("7");
		await userEvent.keyboard("{Home}");
		await expect.poll(active).toBe("0");
		await userEvent.keyboard("{Control>}{End}{/Control}");
		const data = await emojiData("en");
		await expect.poll(active).toBe(String(data.emoji.length - 1));
		await expect.poll(() => heading(screen.container)).toBe("flags");
	});

	it("ArrowDown through unrendered rows", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		search(screen.container).focus();
		await userEvent.keyboard("{ArrowDown}");
		for (let i = 0; i < 40; i++) await userEvent.keyboard("{ArrowDown}");
		const el = document.activeElement as HTMLElement;
		expect(el.classList.contains("ca-emoji__btn")).toBe(true);
		const g = grid(screen.container).getBoundingClientRect();
		const r = el.getBoundingClientRect();
		expect(r.top).toBeGreaterThanOrEqual(g.top - 1);
		expect(r.bottom).toBeLessThanOrEqual(g.bottom + 1);
		expect(cells(screen.container).length).toBeLessThan(160);
	});

	it("is one tab stop", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		const tabbable = cells(screen.container).filter((b) => b.tabIndex === 0);
		expect(tabbable.length).toBe(1);
		expect(tabbable[0].dataset.i).toBe("0");
	});

	it("PageDown moves a screenful, Enter picks", async () => {
		const onpick = vi.fn();
		const screen = await render(Harness, { props: { onpick } });
		await ready(screen.container);
		search(screen.container).focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect.poll(active).toBe("0");
		await userEvent.keyboard("{PageDown}");
		await expect.poll(() => Number(active())).toBeGreaterThan(16);
		await userEvent.keyboard("{Enter}");
		expect(onpick).toHaveBeenCalledTimes(1);
		expect(typeof onpick.mock.calls[0][0].emoji).toBe("string");
	});

	it("ArrowUp from row one returns to search", async () => {
		const screen = await render(Harness, {});
		await ready(screen.container);
		search(screen.container).focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect.poll(active).toBe("0");
		await userEvent.keyboard("{ArrowUp}");
		await expect.poll(() => document.activeElement === search(screen.container)).toBe(true);
	});
});

describe("EmojiPicker tone and recents (#669)", () => {
	const wave = (c: Element) =>
		cells(c).find((b) => b.getAttribute("aria-label") === "waving hand") as HTMLElement | undefined;

	it("the footer picks and remembers a tone", async () => {
		const onpick = vi.fn();
		const screen = await render(Harness, { props: { onpick } });
		await ready(screen.container);
		await userEvent.fill(search(screen.container), "waving hand");
		await expect.poll(() => wave(screen.container)).toBeTruthy();
		await screen.getByRole("radio", { name: "Dark" }).click();
		await expect.poll(() => wave(screen.container)?.textContent).toBe("👋🏿");
		expect(localStorage.getItem("ca-ui.emoji.tone")).toBe("5");
		await wave(screen.container)?.click();
		expect(onpick.mock.calls[0][0].emoji).toBe("👋🏿");
		screen.unmount();
		const again = await render(Harness, {});
		await ready(again.container);
		await expect
			.element(again.getByRole("radio", { name: "Dark" }))
			.toHaveAttribute("aria-checked", "true");
	});

	it("a fixed skinTone hides the choice", async () => {
		localStorage.setItem("ca-ui.emoji.tone", "5");
		const screen = await render(Harness, { props: { skinTone: 2 } });
		await ready(screen.container);
		expect(screen.container.querySelector(".ca-emoji__tones")).toBeNull();
		await userEvent.fill(search(screen.container), "waving hand");
		await expect.poll(() => wave(screen.container)?.textContent).toBe("👋🏼");
	});

	it("a pick comes first next time, capped", async () => {
		const screen = await render(Harness, { props: { recents: 2 } });
		await ready(screen.container);
		expect(screen.container.querySelector(".ca-emoji__head--pinned")?.textContent).not.toBe(
			"Recently used"
		);
		for (const name of [
			"grinning face",
			"grinning face with big eyes",
			"beaming face with smiling eyes",
		]) {
			await screen.getByRole("button", { name, exact: true }).click();
		}
		screen.unmount();
		const again = await render(Harness, { props: { recents: 2 } });
		await ready(again.container);
		expect(heading(again.container)).toBe("Recently used");
		expect(cell(again.container, 0)?.getAttribute("aria-label")).toBe(
			"beaming face with smiling eyes"
		);
		expect(cell(again.container, 1)?.getAttribute("aria-label")).toBe(
			"grinning face with big eyes"
		);
		expect(JSON.parse(localStorage.getItem("ca-ui.emoji.recents") ?? "[]")).toEqual(["😁", "😃"]);
	});

	it("recents 0 keeps no history", async () => {
		const screen = await render(Harness, { props: { recents: 0 } });
		await ready(screen.container);
		await screen.getByRole("button", { name: "grinning face", exact: true }).click();
		expect(localStorage.getItem("ca-ui.emoji.recents")).toBeNull();
	});
});

describe("EmojiPicker custom emoji (#669)", () => {
	const custom = [
		{
			id: "shipit",
			name: "ship it",
			url: "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==",
		},
	];

	it("lists them first, picks give :id:", async () => {
		const onpick = vi.fn();
		const screen = await render(Harness, { props: { customEmoji: custom, onpick } });
		await ready(screen.container);
		expect(heading(screen.container)).toBe("Custom");
		expect(cell(screen.container, 0)?.querySelector("img")?.getAttribute("src")).toBe(
			custom[0].url
		);
		await cell(screen.container, 0)?.click();
		expect(onpick).toHaveBeenCalledWith({ emoji: ":shipit:", name: "ship it", custom: custom[0] });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("finds them by name", async () => {
		const screen = await render(Harness, { props: { customEmoji: custom } });
		await ready(screen.container);
		await userEvent.fill(search(screen.container), "ship");
		await expect.poll(() => cell(screen.container, 0)?.getAttribute("aria-label")).toBe("ship it");
	});
});

describe("EmojiButton (#669)", () => {
	it("opens, picks, closes, restores focus", async () => {
		const onpick = vi.fn();
		const screen = await render(ButtonHarness, { props: { onpick } });
		const trigger = screen.getByRole("button", { name: "Add emoji" });
		await trigger.click();
		await expect.element(screen.getByRole("searchbox", { name: "Search emoji" })).toBeVisible();
		await expect
			.poll(() => document.activeElement?.classList.contains("ca-emoji__input"))
			.toBe(true);
		await expect.poll(() => document.querySelectorAll(".ca-emoji__btn").length).toBeGreaterThan(0);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await userEvent.keyboard("{ArrowDown}");
		await expect.poll(active).toBe("0");
		await userEvent.keyboard("{Enter}");
		expect(onpick).toHaveBeenCalledTimes(1);
		await expect.poll(() => document.querySelector(".ca-emoji")).toBeNull();
		expect(document.activeElement).toBe(trigger.element());
	});

	it("Escape closes and restores focus", async () => {
		const screen = await render(ButtonHarness, {});
		const trigger = screen.getByRole("button", { name: "Add emoji" });
		await trigger.click();
		await expect.poll(() => document.querySelectorAll(".ca-emoji__btn").length).toBeGreaterThan(0);
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => document.querySelector(".ca-emoji")).toBeNull();
		expect(document.activeElement).toBe(trigger.element());
	});

	it("stays open with closeOnPick off", async () => {
		const onpick = vi.fn();
		const screen = await render(ButtonHarness, { props: { onpick, closeOnPick: false } });
		await screen.getByRole("button", { name: "Add emoji" }).click();
		await expect.poll(() => document.querySelectorAll(".ca-emoji__btn").length).toBeGreaterThan(0);
		await userEvent.keyboard("{ArrowDown}");
		await expect.poll(active).toBe("0");
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("{Enter}");
		expect(onpick).toHaveBeenCalledTimes(2);
		expect(document.querySelector(".ca-emoji")).not.toBeNull();
	});

	it("labels the button", async () => {
		const screen = await render(ButtonHarness, { props: { locale: "pt-BR" } });
		expect(screen.getByRole("button", { name: "Add emoji" }).element()).toBeTruthy();
	});
});
