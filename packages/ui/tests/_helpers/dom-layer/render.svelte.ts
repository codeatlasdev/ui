/**
 * Test helpers of the DOM layer (`bun run test:dom`, #1354): `render` with role and text queries, `click` / `press` /
 * `fill`, and `checkA11y` + `toHaveNoViolations` with the same names and meaning as `tests/a11y.ts` in the browser layer,
 * so a ported assertion changes only its query and its action. No layout: `color-contrast` is off here and is checked
 * in browser mode.
 */
import { expect } from "bun:test";
import type { AxeResults, RunOptions } from "axe-core";
import axe from "axe-core";
import { type Component, type ComponentProps, flushSync, mount, tick, unmount } from "svelte";
import { A11Y_EXCEPTIONS, formatViolations } from "../../../src/lib/testing";
import { track } from "./mounted.ts";

declare module "bun:test" {
	interface Matchers<T> {
		/** Pass a result of {@link checkA11y}: no axe violations. */
		toHaveNoViolations(): void;
	}
}

expect.extend({
	toHaveNoViolations(results: unknown) {
		const v = (results as AxeResults).violations;
		return {
			pass: v.length === 0,
			message: () =>
				v.length === 0
					? "expected axe violations, found none"
					: `${v.length} axe violation(s):\n${formatViolations(v)}`,
		};
	},
});

/** `name` matches a role query like Playwright's: a string is a case-insensitive substring, `exact` makes it the whole name. */
export type RoleOptions = { name?: string | RegExp; exact?: boolean };

/** `axe.commons` is not in axe's typings; role and accessible-name computation are what its rules run on. */
type Commons = {
	aria: { getRole(node: unknown): string | null };
	text: { accessibleText(el: Element): string };
};
const commons = (axe as unknown as { commons: Commons }).commons;
const getNode = (axe as unknown as { utils: { getNodeFromTree(el: Element): unknown } }).utils
	.getNodeFromTree;

const hidden = (el: Element) => el.closest('[aria-hidden="true"], [hidden]') !== null;

function nameMatches(actual: string, { name, exact }: RoleOptions): boolean {
	if (name === undefined) return true;
	if (name instanceof RegExp) return name.test(actual);
	return exact ? actual.trim() === name : actual.toLowerCase().includes(name.toLowerCase());
}

/** The elements of `root` with `role` (explicit or implicit) and, when given, an accessible name that matches. */
export function allByRole(
	root: ParentNode,
	role: string,
	options: RoleOptions = {}
): HTMLElement[] {
	axe.setup(root as Element);
	try {
		return [...root.querySelectorAll<HTMLElement>("*")].filter(
			(el) =>
				!hidden(el) &&
				commons.aria.getRole(getNode(el)) === role &&
				nameMatches(commons.text.accessibleText(el), options)
		);
	} finally {
		axe.teardown();
	}
}

/** The one element with `role`; throws on none or several, naming what the page has (a test never guesses). */
export function byRole(root: ParentNode, role: string, options: RoleOptions = {}): HTMLElement {
	const found = allByRole(root, role, options);
	if (found.length === 1) return found[0];
	const label = `role=${role}${options.name === undefined ? "" : ` name=${String(options.name)}`}`;
	throw new Error(
		`${found.length} elements match ${label}; the page is: ${(root as Element).innerHTML}`
	);
}

/** The element with `role`, or null. */
export function queryByRole(
	root: ParentNode,
	role: string,
	options: RoleOptions = {}
): HTMLElement | null {
	return allByRole(root, role, options)[0] ?? null;
}

/** The innermost element whose own text is `text` (substring, case-insensitive; `exact` the whole text). */
export function byText(root: ParentNode, text: string | RegExp, exact = false): HTMLElement {
	const found = [...root.querySelectorAll<HTMLElement>("*")].filter(
		(el) =>
			![...el.children].some((c) => (c.textContent ?? "").trim() !== "") &&
			nameMatches(el.textContent ?? "", { name: text, exact })
	);
	if (found.length !== 1)
		throw new Error(
			`${found.length} elements have the text ${String(text)}; the page is: ${(root as Element).innerHTML}`
		);
	return found[0];
}

export type Rendered = {
	/** The element the component is mounted in (a fresh `<div>` in `<body>`). */
	container: HTMLElement;
	/** What the component's `<script>` exports (`export function open()`). */
	exports: Record<string, unknown>;
	unmount(): void;
	/** Sets props on the mounted component and flushes, like a parent re-rendering with new values. */
	rerender(props: Partial<ComponentProps<Component<any>>>): Promise<void>;
	getByRole(role: string, options?: RoleOptions): HTMLElement;
	getAllByRole(role: string, options?: RoleOptions): HTMLElement[];
	queryByRole(role: string, options?: RoleOptions): HTMLElement | null;
	getByText(text: string | RegExp, exact?: boolean): HTMLElement;
};

/** Mounts `Component` with `props` into the page, flushes it, and unmounts it after the test. */
export function render<C extends Component<any>>(
	Component: C,
	props?: ComponentProps<C>,
	context?: Map<unknown, unknown>
): Rendered {
	const container = document.body.appendChild(document.createElement("div"));
	const reactive = $state({ ...(props ?? {}) }) as Record<string, unknown>;
	const instance = mount(Component, {
		target: container,
		props: reactive as ComponentProps<C>,
		context,
	});
	flushSync();
	let live = true;
	const stop = () => {
		if (!live) return;
		live = false;
		void unmount(instance);
		container.remove();
	};
	track(stop);
	return {
		container,
		exports: instance as Record<string, unknown>,
		unmount: stop,
		async rerender(next) {
			Object.assign(reactive, next);
			await tick();
		},
		getByRole: (role, options) => byRole(container, role, options),
		getAllByRole: (role, options) => allByRole(container, role, options),
		queryByRole: (role, options) => queryByRole(container, role, options),
		getByText: (text, exact) => byText(container, text, exact),
	};
}

/**
 * Resolves once `read()` returns a truthy value, polling every frame; rejects with the last value after `timeout` ms. The
 * limit is only for a condition that never holds: an animation on a loaded machine took more than 1 s (#2308). It stays
 * under the 5 s of a test, so the message above is the one that is printed.
 */
export async function until<T>(read: () => T, timeout = 4_000): Promise<NonNullable<T>> {
	const deadline = Date.now() + timeout;
	for (let value = read(); ; value = read()) {
		if (value) return value as NonNullable<T>;
		if (Date.now() > deadline)
			throw new Error(`condition not met in ${timeout} ms (last value: ${String(value)})`);
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}
}

/** Clicks `el` (a real `click` event, like the user's) and lets Svelte apply the result. */
export async function click(el: Element): Promise<void> {
	(el as HTMLElement).click();
	await tick();
}

/**
 * Focuses `el`, then a key press on it: `keydown` and `keyup` with `key` (`"Enter"`, `"Escape"`, `"ArrowDown"`). What the
 * component's own handlers do with it is tested here; the browser's native activation (Space or Enter on a checkbox or
 * button firing `click`) is not emulated by happy-dom, so a test that relies on it stays in browser mode.
 */
export async function press(
	el: HTMLElement,
	key: string,
	init: KeyboardEventInit = {}
): Promise<void> {
	el.focus();
	for (const type of ["keydown", "keyup"])
		el.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...init }));
	await tick();
}

/** Types `value` into a field: sets it and fires `input`, as one paste would. */
export async function fill(
	el: HTMLInputElement | HTMLTextAreaElement,
	value: string
): Promise<void> {
	el.focus();
	el.value = value;
	el.dispatchEvent(new Event("input", { bubbles: true }));
	await tick();
}

/**
 * Runs axe on `target` with the library's exceptions ({@link A11Y_EXCEPTIONS}) and `color-contrast` off (it needs layout and
 * painted styles: browser mode). Never call concurrently: `axe.run` is not reentrant.
 */
export async function checkA11y(
	target: Element | Document = document,
	options: RunOptions = {}
): Promise<AxeResults> {
	await tick();
	return axe.run(target, {
		resultTypes: ["violations"],
		...options,
		rules: { ...A11Y_EXCEPTIONS, "color-contrast": { enabled: false }, ...options.rules },
	}) as Promise<AxeResults>;
}
