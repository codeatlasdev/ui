import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import EnvBanner from "./EnvBanner.svelte";
import TestAccountBanner from "./TestAccountBanner.svelte";

describe("EnvBanner SSR (#1165)", () => {
	it("EnvBanner leaves nothing in the server HTML", () => {
		const { body } = render(EnvBanner, { props: { label: "Staging" } });
		expect(body).not.toContain("Staging");
		expect(body).not.toContain("ca-env-banner");
	});

	it("TestAccountBanner leaves nothing in the server HTML", () => {
		const { body } = render(TestAccountBanner, { props: {} });
		expect(body).not.toContain("Test account");
		expect(body).not.toContain("ca-env-banner");
	});
});
