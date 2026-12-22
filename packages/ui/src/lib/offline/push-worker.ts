// ─── Push, service worker half ────────────────────────────────────────────────
// Imports `app-badge` and `push-key` only (neither imports anything), so a worker bundle loads this file through
// `@codeatlasdev/ui/offline/worker` without the package root. The page half is `createPushFlow` in `./offline`.

import { setAppBadge } from "../utils/app-badge.js";
import { applicationServerKey } from "./push-key.js";
import { openClickUrl, type WindowClientLike } from "./push-open.js";
import { readPayload, resolveClickUrl } from "./push-payload.js";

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
	 * The small monochrome icon Android shows in the status bar (`NotificationOptions.badge`): a white shape on
	 * transparency, 96 px. Unset, the browser draws its own. Not the unread count, which is the payload's `badge`.
	 */
	statusIcon?: string;
	/**
	 * Where a click may go: a string matches the start of the path (`"/avisos"`), a RegExp is tested against it.
	 * Anything else (another origin, a path outside the list, a malformed URL) opens `root`. Unset, every path of
	 * this origin is allowed.
	 */
	allow?: readonly (string | RegExp)[];
	/** Where a click goes when its URL is not allowed. @default "/" */
	root?: string;
	/** `"message"` hands the URL to the open page (`followPushClicks`) instead of loading it again. @default "navigate" */
	click?: "navigate" | "message";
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

/**
 * Registers the `push`, `notificationclick` and (with `api`) `pushsubscriptionchange` handlers.
 *
 * - **push** shows the notification: the payload's (flat or Declarative Web Push) title, body, tag and icon, else `title` and `icon`. A numeric
 *   `badge` sets the app icon badge (0 clears it); a badge the browser refuses never stops the notification.
 * - **notificationclick** closes the notification, then navigates a window the app already has (a tab on `/login`
 *   needs no listener in the page) and focuses it, or opens one (`click: "message"` posts it to the page instead).
 *   The URL goes through `resolveClickUrl`.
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
						lang: payload.lang,
						dir: payload.dir,
						silent: payload.silent,
						data: { url: payload.url },
						...(options.statusIcon ? { badge: options.statusIcon } : {}),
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
			event.waitUntil(openClickUrl(worker.clients, url, options.click === "message"));
		}
	);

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
