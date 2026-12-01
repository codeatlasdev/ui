// ─── Push, service worker half ────────────────────────────────────────────────
// Imports `app-badge` and `push-key` only (neither imports anything), so a worker bundle loads this file through
// `@codeatlasdev/ui/offline/worker` without the package root. The page half is `createPushFlow` in `./offline`.

import { setAppBadge } from "../utils/app-badge.js";
import { applicationServerKey } from "./push-key.js";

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
}

/** The subscription as the server stores it (`PushSubscription.toJSON()`). */
export type PushSubscriptionRecord = Record<string, unknown>;

export interface PushWorkerApi {
	/** The VAPID public key (base64url), used when the old subscription cannot say which key it had. */
	publicKey(): string | Promise<string>;
	/** Stores the new subscription after the browser replaced the old one. */
	save(subscription: PushSubscriptionRecord): unknown | Promise<unknown>;
}

export interface PushWorkerOptions {
	/** Title of a push that carries none ("AC Comercial"): the name of your app. */
	title: string;
	/** Icon of a push that carries none: the 192 px app icon. */
	icon?: string;
	/**
	 * Where a click may go: a string matches the start of the path (`"/avisos"`), a RegExp is tested against it.
	 * Anything else (another origin, a path outside the list, a malformed URL) opens `root`. Unset, every path of
	 * this origin is allowed.
	 */
	allow?: readonly (string | RegExp)[];
	/** Where a click goes when its URL is not allowed. @default "/" */
	root?: string;
	/**
	 * The same transport as the page. With it the worker handles `pushsubscriptionchange`: it subscribes again with
	 * the key of the old subscription and calls `api.save`, so notifications keep coming after the browser rotates it.
	 */
	api?: PushWorkerApi;
	/** The worker global scope; `self` when omitted. Tests pass a fake. */
	worker?: PushScope;
}

interface Waitable {
	waitUntil(promise: Promise<unknown>): void;
}

interface PushSubscriptionLike {
	toJSON(): PushSubscriptionRecord;
	options?: { applicationServerKey?: BufferSource | null };
}

interface WindowClientLike {
	url: string;
	navigate(url: string): Promise<unknown>;
	focus(): Promise<unknown>;
}

/** The part of `ServiceWorkerGlobalScope` push reads, so this file needs no `lib: webworker`. */
export interface PushScope {
	location: { origin: string };
	registration: {
		showNotification(title: string, options?: Record<string, unknown>): Promise<void>;
		pushManager: {
			subscribe(options: {
				userVisibleOnly: boolean;
				applicationServerKey: BufferSource | string;
			}): Promise<PushSubscriptionLike>;
		};
	};
	clients: {
		matchAll(options?: {
			type?: string;
			includeUncontrolled?: boolean;
		}): Promise<readonly WindowClientLike[]>;
		openWindow(url: string): Promise<unknown>;
	};
	addEventListener(type: string, listener: (event: never) => void): void;
}

const matches = (rules: readonly (string | RegExp)[], path: string) =>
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

/**
 * Registers the `push`, `notificationclick` and (with `api`) `pushsubscriptionchange` handlers.
 *
 * - **push** shows the notification: the payload's title, body, tag and icon, else `title` and `icon`. A numeric
 *   `badge` sets the app icon badge (0 clears it); a badge the browser refuses never stops the notification.
 * - **notificationclick** closes the notification, then navigates a window the app already has (a tab on `/login`
 *   needs no listener in the page) and focuses it, or opens one. The URL goes through `resolveClickUrl`.
 * - **pushsubscriptionchange** subscribes again and hands the new subscription to `api.save`.
 */
export function createPushWorker(options: PushWorkerOptions): void {
	const worker = options.worker ?? (self as unknown as PushScope);
	const root = options.root ?? "/";
	const { origin } = worker.location;

	worker.addEventListener(
		"push",
		(event: Waitable & { data?: { json(): unknown; text(): string } }) => {
			const payload = readPayload(event.data);
			event.waitUntil(
				Promise.all([
					worker.registration.showNotification(payload.title ?? options.title, {
						body: payload.body,
						icon: payload.icon ?? options.icon,
						tag: payload.tag,
						data: { url: payload.url },
					}),
					typeof payload.badge === "number" ? setAppBadge(payload.badge) : undefined,
				])
			);
		}
	);

	worker.addEventListener(
		"notificationclick",
		(event: Waitable & { notification: { data?: { url?: unknown }; close(): void } }) => {
			event.notification.close();
			const url = new URL(
				resolveClickUrl(event.notification.data?.url, origin, options.allow, root),
				origin
			).href;
			event.waitUntil(open(url));
		}
	);

	async function open(url: string) {
		const [tab] = await worker.clients.matchAll({ type: "window", includeUncontrolled: true });
		if (!tab) {
			await worker.clients.openWindow(url);
			return;
		}
		// A window the worker does not control refuses `navigate`: it still comes to the front.
		await tab.navigate(url).catch(() => {});
		await tab.focus();
	}

	const { api } = options;
	if (api)
		worker.addEventListener(
			"pushsubscriptionchange",
			(
				event: Waitable & {
					oldSubscription?: PushSubscriptionLike | null;
					newSubscription?: PushSubscriptionLike | null;
				}
			) => {
				event.waitUntil(
					(async () => {
						const next =
							event.newSubscription ??
							(await worker.registration.pushManager.subscribe({
								userVisibleOnly: true,
								applicationServerKey:
									event.oldSubscription?.options?.applicationServerKey ??
									applicationServerKey(await api.publicKey()),
							}));
						await api.save(next.toJSON());
					})()
				);
			}
		);
}

function readPayload(data: { json(): unknown; text(): string } | undefined): PushPayload {
	if (!data) return {};
	try {
		const value = data.json();
		if (value && typeof value === "object") return value as PushPayload;
	} catch {}
	try {
		const body = data.text();
		return body ? { body } : {};
	} catch {
		return {};
	}
}
