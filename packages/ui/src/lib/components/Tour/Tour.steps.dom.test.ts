import { afterAll, afterEach, describe, expect, it, spyOn } from "bun:test";
import {
	checkA11y,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Tour from "./Tour.svelte";

// happy-dom has no popover API: the anchored step needs these two to open.
const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
const had = { show: proto.showPopover, hide: proto.hidePopover };
proto.showPopover ??= () => {};
proto.hidePopover ??= () => {};
afterAll(() => Object.assign(proto, { showPopover: had.show, hidePopover: had.hide }));
const dialog = () => document.querySelector<HTMLElement>(".ca-tour, dialog");
afterEach(() => document.querySelectorAll("#new, #late").forEach((el) => el.remove()));

describe("Tour steps without and before a target (#2822)", () => {
	it("a step with no target is a centred dialog", async () => {
		render(Tour, { open: true, steps: [{ title: "Welcome", body: "Two minutes." }] });
		const d = await until(() => document.querySelector("dialog"));
		expect(d.textContent).toContain("Welcome");
		expect(d.textContent).toContain("1 of 1");
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("waits for a target that mounts after `before`", async () => {
		const steps = [
			{
				title: "Create",
				body: "Start here.",
				target: "#late",
				before: () => {
					setTimeout(
						() => document.body.insertAdjacentHTML("beforeend", '<button id="late">x</button>'),
						50
					);
				},
			},
		];
		render(Tour, { open: true, steps });
		expect(dialog()).toBeNull();
		await until(() => document.querySelector(".ca-tour"));
		expect(document.querySelector("#late")!.hasAttribute("data-ca-tour-target")).toBe(true);
	});

	it("shows a target that never comes as a centred step, and warns", async () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		render(Tour, {
			open: true,
			timeout: 30,
			steps: [{ title: "Gone", body: "x", target: "#nope" }],
		});
		await until(() => document.querySelector("dialog"));
		expect(warn.mock.calls.flat().join(" ")).toContain("#nope");
		warn.mockRestore();
	});

	it("Escape closes while still waiting", async () => {
		let reason = "";
		render(Tour, {
			open: true,
			onclose: (r: string) => (reason = r),
			steps: [{ title: "Wait", body: "x", target: "#never" }],
		});
		await press(document.body, "Escape");
		expect(reason).toBe("skip");
	});
});
