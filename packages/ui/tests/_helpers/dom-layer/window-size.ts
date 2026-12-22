const NAMES = ["innerWidth", "innerHeight"] as const;
let native: (PropertyDescriptor | undefined)[] | undefined;

/**
 * Overwrites `innerWidth` and `innerHeight` for a detector that reads them. An own property of `window` outlives the
 * file and hides every later `setViewport`, so call `releaseWindowSize()` in `afterEach`. Holding twice is fine.
 */
export function holdWindowSize(width: number, height = window.innerHeight): void {
	native ??= NAMES.map((n) => Object.getOwnPropertyDescriptor(window, n));
	const values = { innerWidth: width, innerHeight: height };
	for (const n of NAMES)
		Object.defineProperty(window, n, { value: values[n], configurable: true, writable: true });
}

/** Puts back what `window` had before the first `holdWindowSize`. */
export function releaseWindowSize(): void {
	for (const [i, n] of NAMES.entries()) {
		const d = native?.[i];
		if (d) Object.defineProperty(window, n, d);
		else if (native) Reflect.deleteProperty(window, n);
	}
	native = undefined;
}
