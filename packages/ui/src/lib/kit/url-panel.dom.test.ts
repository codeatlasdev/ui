import { describe, expect, it, mock } from "bun:test";
import { click, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Dialog from "../components/Dialog/Dialog.svelte";

const entries = ["/orders"];
const page = { url: new URL("http://app.test/orders") };
let after: (nav: unknown) => void = () => {};
function land(path: string, type: string, delta?: number) {
	const from = { url: page.url };
	page.url = new URL(path, "http://app.test");
	after({ from, to: { url: page.url }, type, delta });
}
void mock.module("$app/state", () => ({ page }));
void mock.module("$app/navigation", () => ({
	afterNavigate: (fn: typeof after) => (after = fn),
	goto: async (path: string, options: { replace?: boolean; replaceState?: boolean }) => {
		if (options.replace || options.replaceState) entries[entries.length - 1] = path;
		else entries.push(path);
		land(path, "goto");
	},
}));
history.back = () => {
	entries.pop();
	land(entries.at(-1) as string, "popstate", -1);
};

const { useUrlPanel } = await import("./url-panel.svelte.ts");

describe("useUrlPanel", () => {
	it("costs one history entry per open, and closing gives it back", async () => {
		const panel = useUrlPanel("order");
		await panel.show("1");
		await panel.show("2");
		expect([panel.value, entries.length]).toEqual(["2", 2]);
		panel.props.onOpenChange(false);
		expect([panel.props.open, entries]).toEqual([false, ["/orders"]]);
	});

	it("closes on its own page when it was opened from another one", async () => {
		entries.splice(0, entries.length, "/dashboard", "/orders?order=9");
		page.url = new URL("http://app.test/dashboard");
		const panel = useUrlPanel("order");
		land("/orders?order=9", "link");
		panel.close();
		expect([panel.value, entries]).toEqual([null, ["/dashboard", "/orders"]]);
	});

	it("is closed by the dialog's button, never by the native `close` of one that opens again", async () => {
		entries.splice(0, entries.length, "/orders");
		page.url = new URL("http://app.test/orders");
		const panel = useUrlPanel("order");
		await panel.show("1");
		render(Dialog, { ...panel.props, title: "Order" } as never);
		const dialog = await until(() => document.querySelector("dialog"));
		dialog.dispatchEvent(new Event("close"));
		expect(panel.value).toBe("1");
		await click(dialog.querySelector(".ca-layer-close")!);
		expect([panel.value, entries]).toEqual([null, ["/orders"]]);
	});

	it("stays in the app when the link was opened directly", () => {
		entries.splice(0, entries.length, "/orders?order=9");
		page.url = new URL("http://app.test/orders?order=9");
		const panel = useUrlPanel("order");
		panel.close();
		expect([panel.value, entries]).toEqual([null, ["/orders"]]);
	});
});

describe("useUrlPanel on a path that starts with two slashes", () => {
	it("links to this site", () => {
		page.url = new URL("http://app.test//evil.test/x");
		const { href } = useUrlPanel("order").link("1");
		expect(new URL(href, page.url).origin).toBe("http://app.test");
	});
});
