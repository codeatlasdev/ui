import { describe, expect, it, mock } from "bun:test";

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
		panel.props.onclose();
		expect([panel.props.open, entries]).toEqual([false, ["/orders"]]);
	});

	it("stays in the app when the link was opened directly", () => {
		entries.splice(0, entries.length, "/orders?order=9");
		page.url = new URL("http://app.test/orders?order=9");
		const panel = useUrlPanel("order");
		panel.close();
		expect([panel.value, entries]).toEqual([null, ["/orders"]]);
	});
});
