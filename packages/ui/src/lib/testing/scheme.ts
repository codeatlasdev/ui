// The scheme of an audit visit (#2283). Emulating the system preference is not enough: a theme whose `defaultScheme`
// is "light" or "dark" does not follow it, and every visit would measure that one scheme.

/**
 * Stores the scheme as a user's choice before the page loads, where the theme script and the `colorScheme` store
 * read it. Registered with `page.addInitScript`, so each function is self-contained.
 */
export const holdScheme: Record<"light" | "dark", () => void> = {
	light: () => {
		try {
			localStorage.setItem("ca-scheme", '"light"');
		} catch {} // a page without storage keeps its own scheme
	},
	dark: () => {
		try {
			localStorage.setItem("ca-scheme", '"dark"');
		} catch {}
	},
};
