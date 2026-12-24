/**
 * The path, query and hash of `url` as a link of its own origin. A path that starts with `//`
 * (`https://app//host/x`) read on its own names another site: `/.` in front keeps it a path.
 */
export function localPath(url: URL): string {
	const path = url.pathname + url.search + url.hash;
	return path.startsWith("//") ? `/.${path}` : path;
}
