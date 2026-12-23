import { describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Rail from "./Rail.svelte";

describe("Rail brand (#2787)", () => {
	const modules = [{ id: "home", label: "Home", icon: House, href: "/" }];
	const rail = (props: Record<string, unknown> = {}) =>
		render(Rail, { modules, activeIndex: 0, onSelect: () => {}, separators: true, ...props })
			.container;

	it("shows no mark, and no line under one, in an app that set none", () => {
		const container = rail();
		expect(container.querySelector("nav")?.textContent?.trim()).toBe("");
		expect(container.querySelector(".ca-rail__logo, .ca-rail__sep")).toBeNull();
	});

	it("shows the brand of the app", () => {
		const brand = createRawSnippet(() => ({ render: () => "<span>Acme</span>" }));
		const container = rail({ brand });
		expect(container.querySelector(".ca-rail__logo")?.textContent).toBe("Acme");
		expect(container.querySelector(".ca-rail__sep")).not.toBeNull();
	});
});
