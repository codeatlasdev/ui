import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import AnnotationEditor from "./AnnotationEditor.svelte";

// #2320: a box that hides part of the screenshot.
describe("AnnotationEditor Hide (#2320)", () => {
	it("places an opaque box by keyboard, and Undo and Clear remove it", async () => {
		const { container } = render(AnnotationEditor, {
			src: "blob:shot",
			onsave: () => {},
			oncancel: () => {},
		} as never);
		const button = (name: string) => byRole(container, "button", { name, exact: true });
		const surface = container.querySelector(".ca-annot__surface") as HTMLElement;
		const box = () => container.querySelector("svg.ca-annot__svg rect");
		const place = async () => {
			await press(surface, "Enter");
			await press(surface, "ArrowRight", { shiftKey: true });
			await press(surface, "ArrowDown", { shiftKey: true });
			await press(surface, "Enter");
		};
		await click(button("Hide"));
		await place();
		expect(box()?.getAttribute("fill")).toMatch(/^#[0-9a-f]{6}$/i);
		expect(box()?.hasAttribute("opacity")).toBe(false);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(button("Undo"));
		expect(box()).toBeNull();
		await place();
		await click(button("Clear all"));
		expect(box()).toBeNull();
	});

	it("keeps the Hide box above shapes drawn after it", async () => {
		const { container } = render(AnnotationEditor, {
			src: "blob:shot",
			onsave: () => {},
			oncancel: () => {},
		} as never);
		const surface = container.querySelector(".ca-annot__surface") as HTMLElement;
		for (const tool of ["Hide", "Arrow"]) {
			await click(byRole(container, "button", { name: tool, exact: true }));
			await press(surface, "Enter");
			await press(surface, "ArrowRight", { shiftKey: true });
			await press(surface, "Enter");
		}
		const drawn = [...container.querySelectorAll("svg.ca-annot__svg > *")];
		expect(drawn.map((e) => e.tagName.toLowerCase())).toEqual(["path", "rect"]);
	});
});
