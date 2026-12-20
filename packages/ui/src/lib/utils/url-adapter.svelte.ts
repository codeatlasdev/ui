/** Where the URL lives and how it changes. `historyUrl` (default) or `kitUrl` from `@codeatlasdev/ui/kit`. */
export interface UrlAdapter {
	/** The current URL; reactive (a read inside `$derived` follows navigation). */
	url(): URL;
	/** Go to `url`, adding a history entry or replacing the current one. */
	navigate(url: URL, opts: { replace: boolean }): void | Promise<unknown>;
}

/** Bumped on every navigation this module sees, so a read inside `$derived` re-runs. */
let version = $state(0);
let listening = false;
/**
 * The browser's History API: `pushState`/`replaceState`, back and forward through `popstate`. The
 * URL is always read from `location`, so a `replaceState` by someone else is never shadowed by a copy.
 */
export const historyUrl: UrlAdapter = {
	url() {
		if (typeof location === "undefined") return new URL("http://localhost/");
		if (!listening) {
			listening = true;
			addEventListener("popstate", () => version++);
		}
		void version;
		return new URL(location.href);
	},
	navigate(url, { replace }) {
		history[replace ? "replaceState" : "pushState"](history.state, "", url);
		version++;
	},
};
