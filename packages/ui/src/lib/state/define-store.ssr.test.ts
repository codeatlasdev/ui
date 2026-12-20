import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import StoreProvider from "./StoreProvider.test.svelte";
import StoreReader from "./StoreReader.test.svelte";

/** #1191: two requests rendered at the same time never see each other's state. */
describe("defineStore on the server", () => {
	it("a render nested inside another one (two users at once) keeps each state apart", () => {
		let inner = "";
		const outer = render(StoreProvider, {
			props: {
				user: "alice",
				text: "alice draft",
				during: () => {
					inner = render(StoreProvider, { props: { user: "bob", text: "bob draft" } }).body;
				},
			},
		});
		expect(outer.body).toContain("alice: alice draft");
		expect(outer.body).not.toContain("bob");
		expect(inner).toContain("bob: bob draft");
		expect(inner).not.toContain("alice");
	});

	it("a later request starts from a fresh instance, not the previous one's state", () => {
		render(StoreProvider, { props: { user: "alice", text: "secret" } });
		const next = render(StoreProvider, { props: { user: "bob" } });
		expect(next.body).toContain("bob: ");
		expect(next.body).not.toContain("secret");
	});

	it("reading the store outside its provider names the store and the setter", () => {
		expect(() => render(StoreReader).body).toThrow(/defineStore "editor".*setEditor\(\)/);
	});
});
