import { describe, expect, it } from "bun:test";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./PortLabels.test.svelte";

const port = (root: HTMLElement, id: string) =>
	root.querySelector<HTMLElement>(`[data-port='${id}']`) as HTMLElement;

describe("Canvas port labels (#1835)", () => {
	it("a port carries its tone, and its label is drawn by default", () => {
		const { container } = render(Harness);
		expect(port(container, "yes").dataset.tone).toBe("success");
		expect(port(container, "no").dataset.tone).toBe("error");
		expect(port(container, "in").dataset.tone).toBeUndefined();
		expect(port(container, "yes").textContent).toBe("Approved");
	});

	it("portLabels={false} draws the handles without labels", () => {
		const { container } = render(Harness, { portLabels: false });
		expect(port(container, "yes")).not.toBeNull();
		expect(container.querySelector(".ca-canvas__port-label")).toBeNull();
	});
});

describe("Canvas port placement (#1835)", () => {
	// `ports(node)` returns new objects on every call (`portsOf` does): each port is found by id, not identity.
	it("spreads the ports of a side evenly, not all on its first corner", () => {
		const { container } = render(Harness);
		const t = (id: string) => port(container, id).style.getPropertyValue("--ca-port-t");
		expect(t("in")).toBe("50%");
		expect(Number.parseFloat(t("yes"))).toBeCloseTo(33.33, 1);
		expect(Number.parseFloat(t("no"))).toBeCloseTo(66.67, 1);
	});
});
