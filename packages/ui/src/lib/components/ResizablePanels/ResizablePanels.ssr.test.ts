import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import Harness from "./ResizablePanels.test.svelte";

const panels = (props: object) =>
	render(Harness, { props }).body.match(/<div[^>]*ca-resizable__panel[^>]*>/g) ?? [];
const sizes = (props: object) =>
	panels(props).map((tag) => Number(tag.match(/--ca-panel-size:\s*([\d.]+)/)?.[1]));

// The panels register on mount, after the server is done: its HTML must hold the sizes already,
// or everything that depends on them moves at hydration.
describe("ResizablePanels on the server", () => {
	it("gives each panel its default size", () => {
		expect(sizes({})).toEqual([25, 50, 25]);
	});

	it("gives each panel the app's size", () => {
		expect(sizes({ sizes: [20, 50, 30] })).toEqual([20, 50, 30]);
	});

	it("marks a panel without a default, so CSS gives it what the others leave", () => {
		const [files, editor] = panels({ editor: null });
		expect(files).toContain('data-start="size"');
		expect(editor).toContain('data-start="share"');
		expect(editor).not.toContain("--ca-panel-size");
	});
});
