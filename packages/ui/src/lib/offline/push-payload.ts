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

/** `web_push: 8030` marks a Declarative Web Push message, the shape a browser can show with no worker. */
interface DeclarativePush {
	web_push?: unknown;
	notification?: PushPayload & { navigate?: string };
	app_badge?: unknown;
}

function fromDeclarative({ notification, app_badge }: DeclarativePush): PushPayload {
	const { title, body, icon, tag, lang, dir, silent, navigate } = notification as NonNullable<
		DeclarativePush["notification"]
	>;
	// `app_badge` is a number or a numeric string; `Number("")` would clear the badge.
	const badge = app_badge === "" ? NaN : Number(app_badge);
	return {
		title,
		body,
		icon,
		tag,
		lang,
		dir,
		silent,
		url: navigate,
		badge: Number.isInteger(badge) && badge >= 0 ? badge : undefined,
	};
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
	if (typeof url !== "string" || !url) return root;
	let parsed: URL;
	try {
		parsed = new URL(url, origin);
	} catch {
		return root;
	}
	// `new URL` resolves `/a/../b`, so the allowlist sees the path the browser would request.
	if (parsed.origin !== origin) return root;
	if (allow && !matches(allow, parsed.pathname)) return root;
	return parsed.pathname + parsed.search + parsed.hash;
}

/** The payload of a push: JSON as sent (a declarative message mapped to the flat shape), a plain-text payload as `body`, nothing readable as empty. */
export function readPayload(data: { json(): unknown; text(): string } | undefined): PushPayload {
	if (!data) return {};
	try {
		const value = data.json();
		if (value && typeof value === "object") {
			const declared = value as DeclarativePush;
			return declared.web_push === 8030 && declared.notification
				? fromDeclarative(declared)
				: (value as PushPayload);
		}
	} catch {}
	try {
		const body = data.text();
		return body ? { body } : {};
	} catch {
		return {};
	}
}
