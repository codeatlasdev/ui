// A part of the chat that loads on first use. A part that fails to load is reported and can be asked again;
// reading, sending, stopping and denying never depend on one.
export function lazy<T>(load: () => Promise<{ default: T }>) {
	let current = $state.raw<T>();
	let failed = $state(false);
	let pending = false;
	return {
		get current() {
			return current;
		},
		get failed() {
			return failed;
		},
		load() {
			if (current || pending) return;
			pending = true;
			failed = false;
			load()
				.then((m) => (current = m.default))
				.catch(() => (failed = true))
				.finally(() => (pending = false));
		},
	};
}
