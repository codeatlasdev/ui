import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { resetAllStores } from "./define-store.svelte.js";
import StoreProvider from "./StoreProvider.test.svelte";
import { getEditor } from "./store-fixture.svelte.js";

/** #1191: resetAllStores() returns every live store to a fresh instance; what components hold keeps working. */
describe("defineStore", () => {
	afterEach(() => vi.restoreAllMocks());

	it("resetAllStores puts every instance back to its initial state", async () => {
		const a = await render(StoreProvider, { props: { user: "alice", text: "one" } });
		const b = await render(StoreProvider, { props: { user: "bob", text: "two" } });
		const label = (c: { container: HTMLElement }) =>
			c.container.querySelector('[data-testid="label"]')?.textContent;
		expect(label(a)).toBe("alice: one");
		expect(label(b)).toBe("bob: two");
		(a.container.querySelector("button") as HTMLButtonElement).click();
		await vi.waitFor(() => expect(label(a)).toBe("alice: typed"));
		expect(label(b)).toBe("bob: two");
		resetAllStores();
		await vi.waitFor(() => expect(label(a)).toBe("nobody: "));
		expect(label(b)).toBe("nobody: ");
	});

	it("the store a component holds follows the reset", async () => {
		let held: ReturnType<typeof getEditor> | undefined;
		const screen = await render(StoreProvider, {
			props: { user: "alice", text: "x", during: () => (held = getEditor()) },
		});
		const store = held as ReturnType<typeof getEditor>;
		resetAllStores();
		expect(store.user).toBe("nobody");
		store.draft = "after";
		await vi.waitFor(() =>
			expect(screen.container.querySelector('[data-testid="label"]')?.textContent).toBe(
				"nobody: after"
			)
		);
	});

	it("a store whose tree is gone is no longer reset", async () => {
		let held: ReturnType<typeof getEditor> | undefined;
		const screen = await render(StoreProvider, {
			props: { user: "alice", during: () => (held = getEditor()) },
		});
		const store = held as ReturnType<typeof getEditor>;
		await screen.unmount();
		store.user = "kept";
		resetAllStores();
		expect(store.user).toBe("kept");
	});
});
