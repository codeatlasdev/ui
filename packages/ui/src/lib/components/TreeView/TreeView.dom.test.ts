import { describe, expect, test } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.js";
import TreeView from "./TreeView.svelte";

describe("TreeView ids that are names of Object.prototype", () => {
	test("a closed node called constructor is not loading", () => {
		const nodes = [{ id: "constructor", label: "constructor", hasChildren: true }];
		const { container } = render(TreeView, { nodes, "aria-label": "Files" });
		expect(container.querySelector('[aria-busy="true"]')).toBeNull();
	});
});
