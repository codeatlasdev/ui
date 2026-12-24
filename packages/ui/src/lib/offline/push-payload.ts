// ─── Push, what a push carries and where its click goes: pure functions of the worker half (`push-worker.ts`) ──

/** What the server sends in a push: every field is optional, a plain-text payload becomes `body`. */
export interface PushPayload {
	title?: string;
	body?: string;
	icon?: string;
	/** Tag of the notification: a later push with the same tag replaces it. */
	tag?: string;
	/** Where a click goes (a path of this app). Checked against `allow`. */
	url?: string;
	/** Unread total for the app icon (Badging API): `0` clears it, absent leaves it alone. */
	badge?: number;
	/** `NotificationOptions` of the same names. */
	lang?: string;
	dir?: "auto" | "ltr" | "rtl";
	silent?: boolean;
}

interface DeclarativePush {
	web_push?: unknown;
	notification?: PushPayload & { navigate?: string };
	app_badge?: string | number;
}

/** A path matches a rule list: a string is a prefix of it, a RegExp is tested against it (`allow`, `bypass`, `data`). */
export const matches = (rules: readonly (string | RegExp)[], path: string): boolean =>
	rules.some((rule) => (typeof rule === "string" ? path.startsWith(rule) : rule.test(path)));

/**
 * The URL a notification click opens, as a path of this origin. A URL that is not a string, names another origin
 * (`//evil.test`, `javascript:`), or whose path is outside `allow` gives `root`: a push payload is data from a
 * server, never a place to send the user to.
 */
export function resolveClickUrl(
	url: unknown,
	origin: string,
	allow?: readonly (string | RegExp)[],
	root = "/"
): string {
	if (typeof url === "string" && url)
		try {
			// `new URL` resolves `/a/../b`, so the allowlist sees the path the browser would request.
			const { origin: from, pathname, search, hash } = new URL(url, origin);
			const path = pathname + search + hash;
			// `/.//host` resolves to the path `//host`, which read again is another site: the result is checked too.
			if (from === origin && new URL(path, origin).origin === origin)
				if (!allow || matches(allow, pathname)) return path;
		} catch {}
	return root;
}

/**
 * The payload of a push: JSON as sent, a plain-text payload as `body`, nothing readable as empty. A Declarative
 * Web Push message (`web_push: 8030`, the shape a browser can show with no worker) becomes the flat shape.
 */
export function readPayload(data: { json(): unknown; text(): string } | undefined): PushPayload {
	if (!data) return {};
	try {
		const value = data.json() as DeclarativePush;
		if (value && typeof value === "object") {
			const { web_push, notification: n, app_badge } = value;
			if (web_push !== 8030 || !n) return value as PushPayload;
			return { ...n, url: n.navigate, badge: app_badge == null ? undefined : +app_badge };
		}
	} catch {}
	try {
		const body = data.text();
		return body ? { body } : {};
	} catch {
		return {};
	}
}
