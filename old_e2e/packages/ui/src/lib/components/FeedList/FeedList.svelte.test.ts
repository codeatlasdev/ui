import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import NewItemsPill from "../NewItemsPill/NewItemsPill.svelte";
import Harness from "./FeedListHarness.test.svelte";

// #1131: new items never move a feed the reader has scrolled; a pill counts them and a click inserts them.
type Feed = { push(n?: number): void; ids(): number[]; setLoading(v: boolean): void };
const feed = () => (globalThis as { __feed?: Feed }).__feed as Feed;
const scroller = () => document.querySelector<HTMLElement>('[role="feed"]') as HTMLElement;
const posts = () => [...document.querySelectorAll(".post")].map((p) => p.textContent);

afterEach(() => vi.useRealTimers());

describe("FeedList (#1131)", () => {
	it("is a labelled feed whose articles carry position and set size", async () => {
		await render(Harness, { start: 5, total: 40 });
		const el = scroller();
		expect(el.getAttribute("aria-label")).toBe("Team feed");
		const articles = el.querySelectorAll("article");
		expect(articles).toHaveLength(5);
		expect(articles[0]?.getAttribute("aria-posinset")).toBe("1");
		expect(articles[4]?.getAttribute("aria-posinset")).toBe("5");
		expect(articles[0]?.getAttribute("aria-setsize")).toBe("40");
	});

	it("without a total the set size is the list, or -1 while more pages exist", async () => {
		const screen = await render(Harness, { start: 3 });
		expect(scroller().querySelector("article")?.getAttribute("aria-setsize")).toBe("3");
		await screen.unmount();
		await render(Harness, { start: 3, hasMore: true });
		expect(scroller().querySelector("article")?.getAttribute("aria-setsize")).toBe("-1");
	});

	it("items arriving while the reader is scrolled stay in the buffer and nothing moves", async () => {
		await render(Harness, { start: 40 });
		await expect.element(page.getByText("Post 40")).toBeVisible();
		const el = scroller();
		el.scrollTop = 300;
		await expect.poll(() => el.scrollTop).toBe(300);
		const anchor = [...document.querySelectorAll<HTMLElement>(".post")].find(
			(p) => p.getBoundingClientRect().top > el.getBoundingClientRect().top
		) as HTMLElement;
		const before = anchor.getBoundingClientRect().top;
		feed().push(3);
		await expect.element(page.getByRole("button", { name: "3 new items" })).toBeVisible();
		expect(posts()).not.toContain("Post 43");
		expect(posts()).toHaveLength(40);
		expect(el.scrollTop).toBe(300);
		expect(anchor.getBoundingClientRect().top).toBe(before);
	});

	it("the pill counts every batch, and a click inserts them and scrolls to the top", async () => {
		await render(Harness, { start: 40 });
		const el = scroller();
		el.scrollTop = 400;
		await expect.poll(() => el.scrollTop).toBe(400);
		feed().push(2);
		feed().push(1);
		const pill = page.getByRole("button", { name: "3 new items" });
		await expect.element(pill).toBeVisible();
		await pill.click();
		await expect.poll(() => el.scrollTop).toBe(0);
		expect(posts().slice(0, 3)).toEqual(["Post 43", "Post 42", "Post 41"]);
		expect(posts()).toHaveLength(43);
		await expect.element(pill).not.toBeInTheDocument();
		expect(el.querySelector("article")?.getAttribute("aria-posinset")).toBe("1");
	});

	it("at the top, new items are inserted at once and no pill shows", async () => {
		await render(Harness, { start: 40 });
		feed().push(2);
		await expect.poll(() => posts()[0]).toBe("Post 42");
		expect(page.getByRole("button", { name: /new item/ }).elements()).toHaveLength(0);
	});

	it("scrolling back to the top lets the buffer in", async () => {
		await render(Harness, { start: 40 });
		const el = scroller();
		el.scrollTop = 300;
		await expect.poll(() => el.scrollTop).toBe(300);
		feed().push(2);
		await expect.element(page.getByRole("button", { name: "2 new items" })).toBeVisible();
		el.scrollTop = 0;
		await expect.poll(() => posts()[0]).toBe("Post 42");
		expect(page.getByRole("button", { name: /new item/ }).elements()).toHaveLength(0);
	});

	it("buffer={false} inserts at once even when scrolled", async () => {
		await render(Harness, { start: 40, buffer: false });
		const el = scroller();
		el.scrollTop = 300;
		await expect.poll(() => el.scrollTop).toBe(300);
		feed().push(2);
		await expect.poll(() => posts()[0]).toBe("Post 42");
		expect(page.getByRole("button", { name: /new item/ }).elements()).toHaveLength(0);
	});

	it("announces the buffered batch once, politely", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		await render(Harness, { start: 40 });
		const el = scroller();
		el.scrollTop = 300;
		await expect.poll(() => el.scrollTop).toBe(300);
		feed().push(2);
		await tick();
		feed().push(1);
		await tick();
		vi.advanceTimersByTime(700);
		await expect
			.poll(() => document.querySelector("[data-ca-announcer=polite]")?.textContent)
			.toContain("3 new items");
	});

	it("asks for the next page only when the sentinel is reached", async () => {
		const onloadmore = vi.fn();
		await render(Harness, { start: 40, hasMore: true, onloadmore });
		await settled();
		expect(onloadmore).not.toHaveBeenCalled();
		const el = scroller();
		el.scrollTop = el.scrollHeight;
		await expect.poll(() => onloadmore.mock.calls.length).toBe(1);
	});

	it("does not ask again while a page is loading, and shows the busy state", async () => {
		const onloadmore = vi.fn();
		await render(Harness, { start: 3, hasMore: true, onloadmore });
		await expect.poll(() => onloadmore.mock.calls.length).toBe(1);
		feed().setLoading(true);
		await expect.poll(() => scroller().getAttribute("aria-busy")).toBe("true");
		await settled();
		expect(onloadmore).toHaveBeenCalledTimes(1);
	});

	it("passes axe with the pill showing, on mobile and desktop", async () => {
		for (const [w, h] of [
			[390, 844],
			[1280, 800],
		] as const) {
			await page.viewport(w, h);
			const screen = await render(Harness, { start: 30, hasMore: true });
			scroller().scrollTop = 300;
			feed().push(2);
			await expect.element(page.getByRole("button", { name: "2 new items" })).toBeVisible();
			await settled();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			await screen.unmount();
		}
	});
});

describe("NewItemsPill (#1131)", () => {
	it("shows the count, caps it, and renders nothing at zero", async () => {
		const onclick = vi.fn();
		const screen = await render(NewItemsPill, { count: 120, max: 99, onclick });
		const pill = screen.getByRole("button", { name: "99+ new items" });
		await expect.element(pill).toBeVisible();
		await pill.click();
		expect(onclick).toHaveBeenCalledTimes(1);
		await screen.rerender({ count: 1 });
		await expect.element(screen.getByRole("button", { name: "1 new item" })).toBeVisible();
		await screen.rerender({ count: 0 });
		expect(screen.getByRole("button").elements()).toHaveLength(0);
	});
});
