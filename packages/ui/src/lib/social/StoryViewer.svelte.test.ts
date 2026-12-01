import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { reduceMotion, resetMedia } from "../../../tests/media";
import { settled } from "../../../tests/settled";
import { setLocale } from "../i18n/index.js";
import Harness from "./StoryViewer.test.svelte";

beforeAll(() => setLocale("pt-BR"));
afterAll(() => setLocale("en"));
afterEach(async () => {
	vi.useRealTimers();
	await resetMedia();
});

const idx = () => document.querySelector("[data-testid=index]")?.textContent;
const isOpen = () => document.querySelector("[data-testid=open]")?.textContent;
const stage = () => q<HTMLElement>(document.body, ".ca-story__stage");
const open = async (props = {}) => {
	const screen = await render(Harness, props);
	const trigger = screen.getByRole("button", { name: "Abrir stories" });
	(trigger.element() as HTMLElement).focus();
	await userEvent.keyboard("{Enter}");
	await expect.element(page.getByRole("dialog")).toBeVisible();
	return { screen, trigger };
};

/** One pointer event on the stage at a fraction of its width and height. */
function touch(type: "down" | "up", fx: number, fy = 0.5) {
	const r = stage().getBoundingClientRect();
	stage().dispatchEvent(
		new PointerEvent(`pointer${type}`, {
			bubbles: true,
			pointerId: 7,
			pointerType: "touch",
			isPrimary: true,
			clientX: r.left + r.width * fx,
			clientY: r.top + r.height * fy,
		})
	);
}
const tap = (fx: number) => {
	touch("down", fx);
	touch("up", fx);
};
/** Lets pending handlers and effects run; the bar is running, so never `settled()` (it would finish it). */
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const fill = (i: number) => document.querySelectorAll<HTMLElement>(".ca-story__fill")[i];

describe("StoryViewer taps", () => {
	it("right half advances, left half goes back", async () => {
		await open();
		tap(0.8);
		await expect.poll(idx).toBe("1");
		tap(0.2);
		await expect.poll(idx).toBe("0");
	});

	it("left half on the first story stays on it", async () => {
		await open();
		tap(0.1);
		tap(0.1);
		await frame();
		expect(idx()).toBe("0");
		expect(isOpen()).toBe("true");
	});

	it("right half on the last story closes", async () => {
		const onclose = vi.fn();
		await open({ onclose, start: 2 });
		tap(0.9);
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
		expect(onclose).toHaveBeenCalledOnce();
	});

	it("onindex gets each new index", async () => {
		const onindex = vi.fn();
		await open({ onindex });
		tap(0.9);
		await expect.poll(idx).toBe("1");
		expect(onindex).toHaveBeenCalledWith(1);
	});
});

describe("StoryViewer hold and swipe", () => {
	it("holding pauses the bar and releasing resumes it", async () => {
		vi.useFakeTimers({ toFake: ["performance"] });
		await open();
		const dialog = q(document.body, "dialog.ca-story");
		touch("down", 0.8);
		await expect.poll(() => dialog.hasAttribute("data-paused")).toBe(true);
		vi.advanceTimersByTime(400);
		touch("up", 0.8);
		await expect.poll(() => dialog.hasAttribute("data-paused")).toBe(false);
		// A hold is not a tap: the story did not change.
		expect(idx()).toBe("0");
	});

	it("dragging down 120 px closes", async () => {
		const onclose = vi.fn();
		await open({ onclose });
		touch("down", 0.5, 0.2);
		touch("up", 0.5, 0.2 + 120 / stage().getBoundingClientRect().height);
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
		expect(onclose).toHaveBeenCalledOnce();
	});

	it("a short drag down keeps it open", async () => {
		await open();
		touch("down", 0.5, 0.2);
		touch("up", 0.5, 0.2 + 40 / stage().getBoundingClientRect().height);
		await frame();
		expect(isOpen()).toBe("true");
	});
});

describe("StoryViewer keys and bar", () => {
	it("arrows move, Escape closes and focus returns to the trigger", async () => {
		const onclose = vi.fn();
		const { trigger } = await open({ onclose });
		await userEvent.keyboard("{ArrowRight}");
		await expect.poll(idx).toBe("1");
		await userEvent.keyboard("{ArrowLeft}");
		await expect.poll(idx).toBe("0");
		await userEvent.keyboard("{ArrowLeft}");
		expect(idx()).toBe("0");
		await userEvent.keyboard("{Escape}");
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
		expect(onclose).toHaveBeenCalledOnce();
		await expect.element(trigger).toHaveFocus();
	});

	it("Space pauses and resumes the bar", async () => {
		await open();
		const dialog = q(document.body, "dialog.ca-story");
		await userEvent.keyboard(" ");
		await expect.poll(() => dialog.hasAttribute("data-paused")).toBe(true);
		await userEvent.keyboard(" ");
		await expect.poll(() => dialog.hasAttribute("data-paused")).toBe(false);
	});

	it("the bar has one segment per story and reports the position", async () => {
		await open();
		expect(document.querySelectorAll(".ca-story__seg")).toHaveLength(3);
		await expect
			.element(page.getByRole("progressbar", { name: "Progresso do story" }))
			.toHaveAttribute("aria-valuetext", "Story 1 de 3");
		tap(0.9);
		await expect
			.element(page.getByRole("progressbar"))
			.toHaveAttribute("aria-valuetext", "Story 2 de 3");
	});

	it("the active segment runs and, finished, moves to the next story", async () => {
		await open();
		const anim = fill(0).getAnimations()[0];
		expect(anim.effect?.getComputedTiming().duration).toBe(5000);
		anim.finish();
		await expect.poll(idx).toBe("1");
		expect(fill(0).getAnimations()).toHaveLength(0);
	});

	it("the last segment finishing closes", async () => {
		const onclose = vi.fn();
		await open({ onclose, start: 2 });
		fill(2).getAnimations()[0].finish();
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
		expect(onclose).toHaveBeenCalledOnce();
	});

	it("the pause button stops the animation", async () => {
		await open();
		await page.getByRole("button", { name: "Pausar" }).click();
		expect(fill(0).getAnimations()[0].playState).toBe("paused");
		await page.getByRole("button", { name: "Continuar" }).click();
		expect(fill(0).getAnimations()[0].playState).toBe("running");
	});
});

describe("StoryViewer reduced motion", () => {
	it("the bar does not animate and nothing advances by itself", async () => {
		await reduceMotion();
		await open({ duration: 50 });
		const dialog = q(document.body, "dialog.ca-story");
		expect(dialog.hasAttribute("data-calm")).toBe(true);
		expect(fill(0).getAnimations()).toHaveLength(0);
		expect(getComputedStyle(fill(0)).transform).toBe("matrix(1, 0, 0, 1, 0, 0)");
		expect(page.getByRole("button", { name: "Pausar" }).elements()).toHaveLength(0);
		await settled();
		expect(idx()).toBe("0");
	});

	it("advances by tap and by key", async () => {
		await reduceMotion();
		await open();
		tap(0.9);
		await expect.poll(idx).toBe("1");
		await userEvent.keyboard("{ArrowRight}");
		await expect.poll(idx).toBe("2");
	});
});

describe("StoryViewer a11y", () => {
	it("open dialog has no violations, named after the story", async () => {
		await open();
		await expect.element(page.getByRole("dialog", { name: "Primeiro story" })).toBeVisible();
		// axe settles animations by finishing them: pause the bar so the story stays.
		await userEvent.keyboard(" ");
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("reduced motion has no violations", async () => {
		await reduceMotion();
		await open();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});

describe("StoryRail", () => {
	it("one button per author names it and says whether it is new", async () => {
		const screen = await render(Harness);
		await expect.element(screen.getByRole("button", { name: "Maria story novo" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "João visto" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("selecting an author opens the viewer", async () => {
		const screen = await render(Harness, { start: 1 });
		await screen.getByRole("button", { name: "Maria story novo" }).click();
		await expect.element(page.getByRole("dialog")).toBeVisible();
		expect(idx()).toBe("1");
	});
});
