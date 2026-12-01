import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cdp, userEvent } from "vitest/browser";
import { themeScript } from "../theme-script.js";

// #1229 (AC7, AC8, AC12): one focus policy in the core. After a pointer press, a focus moved by script
// (a menu returning focus, a layer focusing its first control) draws no ring, even where the engine
// says `:focus-visible` (WebKit does, for every programmatic focus); a key brings the ring back; a text
// field always shows it. Chromium does not light the ring on a programmatic focus after a pointer, so
// the test forces `:focus-visible` through CDP: that is what WebKit reports in the same state.

const html = document.documentElement;
let box: HTMLElement;

beforeAll(() => {
	// The modality listeners live in the theme init script, which every app runs before any input.
	new Function(themeScript())();
});

afterEach(() => box?.remove());

function mount() {
	box = document.createElement("div");
	box.innerHTML = `<p id="blank">Text</p><button id="a">A</button><button id="b">B</button><input id="field" aria-label="Name" />`;
	document.body.append(box);
	return (id: string) => document.getElementById(id) as HTMLElement;
}

/** Makes the engine report `:focus-visible` on `el`, as WebKit does for a scripted focus. */
async function forceFocusVisible(el: HTMLElement) {
	el.id ||= `fv-${Math.random().toString(36).slice(2)}`;
	const session = cdp();
	await session.send("DOM.enable");
	await session.send("CSS.enable");
	const { root } = (await session.send("DOM.getDocument", { depth: -1, pierce: true })) as {
		root: { nodeId: number };
	};
	// The test runs in an iframe: find the node by id across frames.
	const { nodeIds } = (await session.send("DOM.querySelectorAll", {
		nodeId: root.nodeId,
		selector: "iframe",
	})) as { nodeIds: number[] };
	for (const frame of nodeIds) {
		const { node } = (await session.send("DOM.describeNode", { nodeId: frame, depth: 1 })) as {
			node: { contentDocument?: { nodeId?: number; backendNodeId: number } };
		};
		const doc = node.contentDocument;
		if (!doc) continue;
		const { nodeIds: docIds } = (await session.send("DOM.pushNodesByBackendIdsToFrontend", {
			backendNodeIds: [doc.backendNodeId],
		})) as { nodeIds: number[] };
		const { nodeId } = (await session.send("DOM.querySelector", {
			nodeId: docIds[0],
			selector: `#${el.id}`,
		})) as { nodeId: number };
		if (nodeId) {
			await session.send("CSS.forcePseudoState", {
				nodeId,
				forcedPseudoClasses: ["focus", "focus-visible"],
			});
			return;
		}
	}
	throw new Error(`no node #${el.id}`);
}

const ring = (el: HTMLElement) => getComputedStyle(el).outlineStyle;

describe("focus modality (#1229)", () => {
	it("a scripted focus after a pointer press draws no ring (AC7)", async () => {
		const el = mount();
		await userEvent.click(el("blank"));
		expect(html.getAttribute("data-ca-focus")).toBe("pointer");
		el("b").focus();
		await forceFocusVisible(el("b"));
		expect(ring(el("b"))).toBe("none");
	});

	it("Tab after a pointer press brings the ring back (AC8)", async () => {
		const el = mount();
		await userEvent.click(el("blank"));
		el("a").focus();
		await userEvent.tab();
		expect(html.getAttribute("data-ca-focus")).toBe("keyboard");
		expect(document.activeElement).toBe(el("b"));
		expect(ring(el("b"))).not.toBe("none");
	});

	it("a text field shows its ring after a pointer press too (AC12)", async () => {
		const el = mount();
		await userEvent.click(el("field"));
		expect(html.getAttribute("data-ca-focus")).toBe("pointer");
		await forceFocusVisible(el("field"));
		expect(ring(el("field"))).not.toBe("none");
	});

	it("a wrapper ring (data-ca-ring) follows the same policy (#1464)", async () => {
		box = document.createElement("div");
		box.innerHTML = `<p id="blank">Text</p><span id="wrap" data-ca-ring><input id="cb" type="checkbox" aria-label="Accept" /></span>`;
		document.body.append(box);
		const el = (id: string) => document.getElementById(id) as HTMLElement;
		await userEvent.click(el("blank"));
		el("cb").focus();
		await forceFocusVisible(el("cb"));
		expect(ring(el("wrap"))).toBe("none");
		await userEvent.keyboard("{Shift}");
		expect(html.getAttribute("data-ca-focus")).toBe("keyboard");
		expect(ring(el("wrap"))).toBe("solid");
	});

	it("a shortcut with a modifier does not switch the modality", async () => {
		const el = mount();
		await userEvent.click(el("blank"));
		await userEvent.keyboard("{Control>}c{/Control}");
		expect(html.getAttribute("data-ca-focus")).toBe("pointer");
	});
});
