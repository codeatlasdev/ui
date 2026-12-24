import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import {
	byRole,
	press,
	queryByRole,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import FeedList from "./FeedList.svelte";

type Post = { id: string; mine?: boolean };
const item = createRawSnippet((p: () => Post) => ({ render: () => `<span>${p().id}</span>` }));
const posts = (...ids: string[]): Post[] => ids.map((id) => ({ id, mine: id.startsWith("me") }));

function feed(first: Post[], props: Record<string, unknown> = {}) {
	const screen = render(FeedList, {
		items: first,
		item,
		getKey: (p: Post) => p.id,
		label: "Feed",
		...props,
	} as never);
	const list = byRole(screen.container, "feed");
	const shown = () => [...list.querySelectorAll("article")].map((a) => a.textContent?.trim());
	const pill = () => queryByRole(screen.container, "button", { name: /new item/ });
	const send = async (next: Post[]) => {
		await screen.rerender({ items: next } as never);
		flushSync();
	};
	return { ...screen, list, shown, pill, send };
}

describe("FeedList holds (#2556)", () => {
	it("never holds the reader's own item", async () => {
		const f = feed(posts("b", "a"), { holds: (p: Post) => !p.mine });
		f.list.scrollTop = 200;
		await f.send(posts("c", "me1", "b", "a"));
		expect(f.shown()).toEqual(["me1", "b", "a"]);
		expect(f.pill()?.textContent).toContain("1");
	});

	it("counts an arrival under a pinned item", async () => {
		const f = feed(posts("pin", "b", "a"));
		f.list.scrollTop = 200;
		await f.send(posts("pin", "c", "b", "a"));
		expect(f.shown()).toEqual(["pin", "b", "a"]);
		expect(f.pill()?.textContent).toContain("1");
	});

	it("does not hold an older page appended at the end", async () => {
		const f = feed(posts("c", "b"));
		f.list.scrollTop = 200;
		await f.send(posts("c", "b", "a"));
		expect(f.shown()).toEqual(["c", "b", "a"]);
	});

	it("Page Down and Page Up walk the articles, Ctrl+Home and Ctrl+End leave", async () => {
		const before = document.body.appendChild(document.createElement("button"));
		const f = feed(posts("b", "a"));
		const after = document.body.appendChild(document.createElement("button"));
		for (const b of [before, after]) b.checkVisibility = () => true;
		const [first, second] = f.list.querySelectorAll("article");
		first.focus();
		await press(first, "PageDown");
		expect(document.activeElement).toBe(second);
		await press(second, "PageUp");
		expect(document.activeElement).toBe(first);
		await press(first, "End", { ctrlKey: true });
		expect(document.activeElement).toBe(after);
		first.focus();
		await press(first, "Home", { ctrlKey: true });
		expect(document.activeElement).toBe(before);
		before.remove();
		after.remove();
	});
});
