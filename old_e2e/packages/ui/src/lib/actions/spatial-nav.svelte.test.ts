import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { checkA11y } from "../../../tests/a11y";
import { spatialNav } from "./spatial-nav.js";

// #1151: the arrows of a remote move focus by geometry, Enter activates, Escape goes back.
const at = (l: number, t: number) =>
	`position:absolute;left:${l}px;top:${t}px;width:100px;height:60px`;

let cleanup: (() => void) | undefined;
afterEach(() => {
	cleanup?.();
	cleanup = undefined;
	document.body.innerHTML = "";
});

function mount(
	html: string,
	opts?: Parameters<typeof spatialNav>[1]
): { root: HTMLElement; el: (id: string) => HTMLElement } {
	const root = document.createElement("main");
	root.setAttribute("aria-label", "Panel");
	root.style.cssText = "position:relative;height:400px";
	root.innerHTML = html;
	document.body.append(root);
	const act = spatialNav(root, opts);
	cleanup = () => act?.destroy?.();
	return { root, el: (id) => root.querySelector<HTMLElement>(`#${id}`) as HTMLElement };
}

const GRID = `
	<button id="a" style="${at(0, 0)}">A</button>
	<button id="b" style="${at(200, 0)}">B</button>
	<button id="c" style="${at(0, 150)}">C</button>
	<button id="d" style="${at(200, 150)}">D</button>`;

describe("spatialNav (#1151)", () => {
	it("moves focus to the nearest neighbour on the side of the arrow", async () => {
		const { el } = mount(GRID);
		el("a").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(el("b"));
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement).toBe(el("d"));
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement).toBe(el("c"));
		await userEvent.keyboard("{ArrowUp}");
		expect(document.activeElement).toBe(el("a"));
	});

	it("stays put at the edge and keeps the page from scrolling", async () => {
		const { el, root } = mount(GRID);
		el("a").focus();
		const seen: boolean[] = [];
		root.addEventListener("keydown", (e) => seen.push(e.defaultPrevented), { once: true });
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement).toBe(el("a"));
		expect(seen).toEqual([true]);
	});

	it("skips disabled, hidden and inert items", async () => {
		const { el } = mount(`
			<button id="a" style="${at(0, 0)}">A</button>
			<button id="x" style="${at(150, 0)}" disabled>X</button>
			<button id="y" style="${at(260, 0)};display:none">Y</button>
			<div inert style="${at(370, 0)}"><button id="z">Z</button></div>
			<button id="b" style="${at(500, 0)}">B</button>`);
		el("a").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(el("b"));
	});

	it("reaches a contenteditable field like Tab does", async () => {
		const { el } = mount(`
			<button id="a" style="${at(0, 0)}">A</button>
			<div id="b" contenteditable="true" style="${at(150, 0)}">B</div>`);
		el("a").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(el("b"));
	});

	it("focuses the first item when focus is on the container", async () => {
		const { el, root } = mount(GRID);
		root.tabIndex = -1;
		root.focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement).toBe(el("a"));
	});

	it("Enter activates a focusable card once and a button is left to itself", async () => {
		const { el } = mount(`
			<div id="card" tabindex="0" role="button" style="${at(0, 0)}">Card</div>
			<button id="btn" style="${at(200, 0)}">Btn</button>`);
		const card = vi.fn();
		const btn = vi.fn();
		el("card").addEventListener("click", card);
		el("btn").addEventListener("click", btn);
		el("card").focus();
		await userEvent.keyboard("{Enter}");
		expect(card).toHaveBeenCalledTimes(1);
		el("btn").focus();
		await userEvent.keyboard("{Enter}");
		expect(btn).toHaveBeenCalledTimes(1);
	});

	it("Escape calls onback once", async () => {
		const onback = vi.fn();
		const { el } = mount(GRID, { onback });
		el("a").focus();
		await userEvent.keyboard("{Escape}");
		expect(onback).toHaveBeenCalledTimes(1);
	});

	it("Escape that something already handled does not go back", async () => {
		const onback = vi.fn();
		const { el, root } = mount(GRID, { onback });
		root.addEventListener("keydown", (e) => e.preventDefault(), true);
		el("a").focus();
		await userEvent.keyboard("{Escape}");
		expect(onback).not.toHaveBeenCalled();
	});

	it("a text field keeps its caret keys until the caret is at the edge", async () => {
		const { el } = mount(`
			<input id="q" aria-label="Search" value="ab" style="${at(0, 0)}" />
			<button id="b" style="${at(200, 0)}">B</button>
			<button id="c" style="${at(0, 150)}">C</button>`);
		const q = el("q") as HTMLInputElement;
		q.focus();
		q.setSelectionRange(0, 0);
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(q);
		expect(q.selectionStart).toBe(1);
		await userEvent.keyboard("{ArrowRight}");
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(el("b"));
		q.focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement).toBe(el("c"));
	});

	it("autofocus focuses the first item and update swaps the handler", async () => {
		const first = vi.fn();
		const second = vi.fn();
		const root = document.createElement("main");
		root.innerHTML = `<button id="a">A</button>`;
		document.body.append(root);
		const act = spatialNav(root, { autofocus: true, onback: first });
		expect(document.activeElement?.id).toBe("a");
		act?.update?.({ onback: second });
		await userEvent.keyboard("{Escape}");
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
		act?.destroy?.();
		await userEvent.keyboard("{Escape}");
		expect(second).toHaveBeenCalledTimes(1);
	});

	it("has no a11y violations while a remote moves focus", async () => {
		const { el, root } = mount(GRID);
		el("a").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(await checkA11y(root)).toHaveNoViolations();
	});
});
