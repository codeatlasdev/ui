import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./UrlState.test.svelte";

// #1020: the URL is the screen's state. A reload or a shared link restores it, back and forward walk
// through it, typing never fills the history, and two writes in a row are one navigation.
const state = () => document.querySelector("[data-testid=state]")?.textContent;
let start = "";
// history.length cannot count entries after a back (a push truncates the forward ones): count calls.
const calls = { push: 0, replace: 0 };
const push = history.pushState.bind(history);
const replace = history.replaceState.bind(history);
beforeEach(() => {
	start = location.href;
	calls.push = 0;
	calls.replace = 0;
	history.pushState = (...a: Parameters<History["pushState"]>) => {
		calls.push++;
		push(...a);
	};
	history.replaceState = (...a: Parameters<History["replaceState"]>) => {
		calls.replace++;
		replace(...a);
	};
});
afterEach(() => {
	history.pushState = push;
	history.replaceState = replace;
	replace(history.state, "", start);
});

const go = (search: string) => {
	const u = new URL(start);
	u.search = search;
	replace(history.state, "", u);
};

describe("useUrlState (#1020)", () => {
	it("reads the URL on mount: a reload or a shared link restores the screen", async () => {
		go("?f=unread&q=ana&p=4&other=keep");
		await render(Harness);
		expect(state()).toBe("unread|ana|4");
		expect(page.getByRole("textbox", { name: "Search" }).element()).toHaveProperty("value", "ana");
	});

	it("an invalid value reads as the default", async () => {
		go("?f=bogus&p=x");
		await render(Harness);
		expect(state()).toBe("all||1");
	});

	it("a change adds a history entry, back restores, other params stay", async () => {
		go("?other=keep");
		await render(Harness);
		await page.getByRole("button", { name: "Mine" }).click();
		await expect.poll(() => new URL(location.href).search).toBe("?other=keep&f=mine");
		expect(calls).toEqual({ push: 1, replace: 0 });
		expect(state()).toBe("mine||1");
		history.back();
		await expect.poll(state).toBe("all||1");
	});

	it("two writes in one tick are one navigation; a default leaves the URL", async () => {
		go("");
		await render(Harness);
		await page.getByRole("button", { name: "Two writes" }).click();
		await expect.poll(() => new URL(location.href).search).toBe("?f=mine&p=3");
		expect(calls).toEqual({ push: 1, replace: 0 });
	});

	it("typing keeps every key and replaces the entry; back takes the field with it", async () => {
		go("");
		await render(Harness);
		await page.getByRole("button", { name: "Unread page 2" }).click();
		await expect.poll(state).toBe("unread||2");
		calls.push = 0;
		const field = page.getByRole("textbox", { name: "Search" });
		await userEvent.type(field, "ana maria");
		await expect.poll(() => new URL(location.href).searchParams.get("q")).toBe("ana maria");
		expect(field.element()).toHaveProperty("value", "ana maria");
		expect(calls.push).toBe(0);
		expect(calls.replace).toBeGreaterThan(0);
		history.back();
		await expect.poll(state).toBe("all||1");
		await expect.poll(() => (field.element() as HTMLInputElement).value).toBe("");
	});
});
