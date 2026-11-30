import { describe, expect, it, vi } from "vitest";

// `$app/*` only exists inside a SvelteKit app: stand-ins that record the navigation.
const kit = vi.hoisted(() => ({
	calls: [] as [string, unknown][],
	url: new URL("http://localhost/deals?other=1"),
}));
vi.mock("$app/state", () => ({
	page: {
		get url() {
			return kit.url;
		},
	},
}));
vi.mock("$app/navigation", () => ({
	goto: (url: URL, opts: unknown) => {
		kit.calls.push([url.toString(), opts]);
		return Promise.resolve();
	},
}));

const { kitUrl } = await import("./url-state.js");

// #1020: inside SvelteKit the state reads `page.url` and moves with `goto`, keeping focus and scroll,
// so `load` sees the params; a `replace` change replaces the history entry.
describe("kitUrl (#1020)", () => {
	it("reads page.url and navigates with goto, focus and scroll kept", async () => {
		expect(kitUrl.url().searchParams.get("other")).toBe("1");
		await kitUrl.navigate(new URL("http://localhost/deals?other=1&q=ana"), { replace: true });
		expect(kit.calls).toEqual([
			[
				"http://localhost/deals?other=1&q=ana",
				{ replace: true, reset: false, replaceState: true, keepFocus: true, noScroll: true },
			],
		]);
	});
});
