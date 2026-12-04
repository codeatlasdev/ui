// Stand-in for SvelteKit's `$app/navigation` so Vite can resolve kit modules in component tests.
// Tests that exercise navigation replace it with `vi.mock("$app/navigation", ...)`.
export function afterNavigate(_callback: (navigation: { type: string }) => void): void {}
export function beforeNavigate(_callback: (navigation: { type: string }) => void): void {}
export function goto(_url: string | URL, _opts?: Record<string, unknown>): Promise<void> {
	return Promise.resolve();
}
export function preloadCode(_route: string): Promise<void> {
	return Promise.resolve();
}
