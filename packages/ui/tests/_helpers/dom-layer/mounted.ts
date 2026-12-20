/**
 * Every component a DOM test mounted and has not unmounted. The preload's `afterEach` unmounts them before it
 * empties `<body>`. `render` cannot own that hook: bun evaluates a helper module once per run, so a top-level
 * `afterEach` in it runs only for the first test file that loads it, and every later file's components (their
 * effects, document listeners and layer-stack entries) leaked into the next files (#1789).
 */
const mounted = new Set<() => void>();

/** Registers the unmount of a component a test mounted. */
export function track(stop: () => void): void {
	mounted.add(stop);
}

/** Unmounts every tracked component. */
export function unmountAll(): void {
	for (const stop of mounted) stop();
	mounted.clear();
}
