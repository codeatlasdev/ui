import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { flushSync } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	queryByRole,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./FeedList.test.svelte";

// happy-dom lays out nothing: the geometry and the observer are the two things stood in for.
const Real = globalThis.IntersectionObserver;
let observed: { options?: IntersectionObserverInit; end(): void }[] = [];
const observe = () => {
	observed = [];
	globalThis.IntersectionObserver = class {
		constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
			observed.push({
				options,
				end: () => cb([{ isIntersecting: true } as IntersectionObserverEntry], this as never),
			});
		}
		observe() {}
		disconnect() {}
	} as unknown as typeof IntersectionObserver;
};
afterEach(() => {
	globalThis.IntersectionObserver = Real;
});

const placeAt = (el: Element, top: () => number) =>
	(el.getBoundingClientRect = () => ({ top: top() }) as DOMRect);

function feed(props: Record<string, unknown> = {}) {
	observe();
	const screen = render(Harness, { scroll: "page", ...props });
	const list = byRole(screen.container, "listbox");
	const arrive = (name: string) => {
		(screen.exports.arrive as (c: { id: string; name: string }) => void)({ id: name, name });
		flushSync();
	};
	const names = () => [...list.querySelectorAll("[role='option']")].map((o) => o.textContent);
	const pill = () => queryByRole(screen.container, "button", { name: /new item/ });
	return { ...screen, list, arrive, names, pill };
}

const scrolled = () => {
	document.dispatchEvent(new Event("scroll"));
	flushSync();
};

describe('FeedList scroll="page" (#2332)', () => {
	it("watches the end against the viewport, with rootMargin", () => {
		const onloadmore = mock();
		feed({ hasMore: true, onloadmore, rootMargin: "200px" });
		expect(observed.at(-1)?.options).toEqual({ root: null, rootMargin: "200px" });
		expect(onloadmore).not.toHaveBeenCalled();
		observed.at(-1)?.end();
		expect(onloadmore).toHaveBeenCalledTimes(1);
	});

	it("holds arrivals once the page is past the list top; the pill lets them in", async () => {
		const { container, list, arrive, names, pill } = feed();
		let top = 0;
		placeAt(list, () => top);
		scrolled();
		arrive("Bia");
		expect(names()[0]).toBe("Bia");
		top = -300;
		scrolled();
		arrive("Caio");
		expect(names()[0]).toBe("Bia");
		expect(await checkA11y(container)).toHaveNoViolations();
		const scrollBy = spyOn(window, "scrollBy").mockImplementation(() => {});
		await click(pill()!);
		expect(names()[0]).toBe("Caio");
		expect(scrollBy).toHaveBeenCalledWith(0, -300);
		scrollBy.mockRestore();
	});

	it("counts the top from below --ca-sticky-top", () => {
		const { list, arrive, names } = feed();
		list.style.scrollMarginTop = "56px";
		placeAt(list, () => 10);
		arrive("Bia");
		expect(names()[0]).toBe("Maria");
	});

	it("measures against the element that scrolls the page, when a shell does", () => {
		const { container, list, arrive, names } = feed({ hasMore: true });
		const shell = container;
		shell.style.overflowY = "auto";
		Object.defineProperty(shell, "scrollHeight", { value: 900 });
		Object.defineProperty(shell, "clientHeight", { value: 600 });
		placeAt(shell, () => 64);
		let top = 64;
		placeAt(list, () => top);
		arrive("Bia");
		expect(names()[0]).toBe("Bia");
		expect(observed.at(-1)?.options?.root).toBe(shell);
		top = 0;
		arrive("Caio");
		expect(names()[0]).toBe("Bia");
	});

	it("lets the buffer in when the reader scrolls back up", () => {
		const { list, arrive, names, pill } = feed();
		let top = -300;
		placeAt(list, () => top);
		scrolled();
		arrive("Bia");
		expect(pill()).not.toBeNull();
		top = 0;
		scrolled();
		expect(names()[0]).toBe("Bia");
		expect(pill()).toBeNull();
	});
});
