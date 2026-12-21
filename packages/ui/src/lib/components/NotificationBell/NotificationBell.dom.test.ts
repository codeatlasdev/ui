import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { detect } from "../../testing/detectors.ts";
import NotificationBell from "./NotificationBell.svelte";

// #1841: the corner count of the bell is an indicator on the control, not its label, so `optical-center`
// does not measure it against the middle of the button. happy-dom lays nothing out: every box is a 32px
// square and every text line sits 8px above it, so any control label the detector measures is off-centre.
const proto = {
	rect: Element.prototype.getBoundingClientRect,
	rects: Range.prototype.getClientRects,
	ctx: HTMLCanvasElement.prototype.getContext,
};
beforeEach(() => {
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 32, 32);
	Range.prototype.getClientRects = () => [new DOMRect(0, -8, 8, 12)] as unknown as DOMRectList;
	HTMLCanvasElement.prototype.getContext = (() => ({
		font: "",
		measureText: () => ({ actualBoundingBoxAscent: 8, fontBoundingBoxAscent: 10 }),
	})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = proto.rect;
	Range.prototype.getClientRects = proto.rects;
	HTMLCanvasElement.prototype.getContext = proto.ctx;
});

const centring = async () =>
	(await detect(window, { only: ["optical-center"] })).map((f) => f.selector ?? "");

describe("NotificationBell corner count (#1841)", () => {
	it("is an indicator: optical-center does not measure it as the label", async () => {
		const { container } = render(NotificationBell, { count: 1 });
		const trigger = container.querySelector("button") as HTMLButtonElement;
		expect(await centring()).not.toContain(`#${trigger.id}`);
	});

	it("a label of the control is still measured", async () => {
		const { container } = render(NotificationBell, { count: 1 });
		const save = container.appendChild(document.createElement("button"));
		save.id = "save";
		save.textContent = "Save";
		expect(await centring()).toContain("#save");
	});

	it("the digit is a label of its pill, so it takes the cap-height trim", () => {
		const { container } = render(NotificationBell, { count: 1 });
		expect(container.querySelector(".ca-badge .ca-badge__label")?.textContent).toBe("1");
	});
});
