/** A ResizeObserver the test drives: happy-dom lays nothing out, so nothing would ever be reported. */
export interface HeldResize {
	/** Reports every observed element at this laid-out height. */
	deliver(height: number): void;
	/** Puts the native observer back. Call it in `afterEach`. */
	restore(): void;
}

/** Replaces `ResizeObserver` until `restore()`. Call it in `beforeEach`, before the component mounts. */
export function holdResize(): HeldResize {
	const native = globalThis.ResizeObserver;
	const observers: { cb: ResizeObserverCallback; els: Set<Element> }[] = [];
	globalThis.ResizeObserver = class {
		#els = new Set<Element>();
		constructor(cb: ResizeObserverCallback) {
			observers.push({ cb, els: this.#els });
		}
		observe(el: Element) {
			this.#els.add(el);
		}
		unobserve(el: Element) {
			this.#els.delete(el);
		}
		disconnect() {
			this.#els.clear();
		}
	} as unknown as typeof ResizeObserver;
	const entry = (target: Element, height: number) =>
		({
			target,
			borderBoxSize: [{ blockSize: height, inlineSize: 300 }],
		}) as unknown as ResizeObserverEntry;
	return {
		deliver(height) {
			for (const o of observers)
				if (o.els.size)
					o.cb(
						[...o.els].map((el) => entry(el, height)),
						{} as ResizeObserver
					);
		},
		restore: () => {
			globalThis.ResizeObserver = native;
		},
	};
}
