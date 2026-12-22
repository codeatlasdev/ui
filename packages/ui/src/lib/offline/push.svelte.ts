// ─── Push, page half: permission, subscription, states ─────────────────────────

import { applicationServerKey } from "./push-key.js";

/**
 * Where the flow is:
 * - `unsupported`: no service worker, Push API or Notification API here (an iPhone outside the Home Screen app).
 * - `idle`: nothing asked yet, or the subscription is gone: show the pre-prompt, `enable()` on its button.
 * - `subscribing`: the browser prompt or the server call is open.
 * - `subscribed`: the browser has a subscription. The server is asked only by `enable()`: see it to save again.
 * - `denied`: the user blocked notifications. A page cannot ask again: show how to allow them, then `refresh()`.
 * - `error`: the subscription or `api.save` failed; `error` holds the reason and `enable()` tries again.
 */
export type PushState = "unsupported" | "idle" | "subscribing" | "subscribed" | "denied" | "error";

export interface PushApi {
	/** The VAPID public key (base64url). */
	publicKey(): string | Promise<string>;
	/** Stores the subscription (`PushSubscription.toJSON()`) for the signed-in user. Reject when the server did not take it. */
	save(subscription: Record<string, unknown>): unknown | Promise<unknown>;
	/** Forgets one subscription on the server; called by `disable()` with its endpoint. */
	remove?(endpoint: string): unknown | Promise<unknown>;
}

/** The part of `PushSubscription` the flow uses. */
interface Subscription {
	endpoint: string;
	toJSON(): Record<string, unknown>;
	unsubscribe(): Promise<boolean>;
}

/** The part of `ServiceWorkerRegistration` the flow uses. */
export interface PushRegistration {
	pushManager: {
		getSubscription(): Promise<Subscription | null>;
		subscribe(options: {
			userVisibleOnly: boolean;
			applicationServerKey: BufferSource;
		}): Promise<Subscription>;
	};
}

export interface PushFlowOptions {
	api: PushApi;
	/** The service worker registration, `undefined` when push cannot work. @default `navigator.serviceWorker.ready` when the Push API exists */
	registration?: () => Promise<PushRegistration | undefined>;
	/** Notification permission. @default `Notification.permission` and `Notification.requestPermission()` */
	permission?: { get(): NotificationPermission; request(): Promise<NotificationPermission> };
}

export interface PushFlow {
	/** Reactive. See `PushState`. */
	readonly state: PushState;
	/** The reason of the last `error`, else `undefined`. Reactive. */
	readonly error: unknown;
	/** Settles when the first read of the permission and the subscription is done. */
	readonly ready: Promise<void>;
	/** Asks for permission when undecided, subscribes (or reuses the subscription) and saves it. Resolves whether it ended `subscribed`. Run it from a click; on a `subscribed` flow it saves again, with no prompt. */
	enable(): Promise<boolean>;
	/** The user turned push off: `api.remove` with the endpoint, then unsubscribes. Sign-out must not call it (the device keeps its subscription). */
	disable(): Promise<void>;
	/** Reads the permission and the subscription again. Runs by itself when the tab becomes visible, which is when someone comes back from the browser settings. */
	refresh(): Promise<void>;
	/** Removes the listener. */
	destroy(): void;
}

const browserRegistration = async (): Promise<PushRegistration | undefined> =>
	typeof navigator !== "undefined" &&
	"serviceWorker" in navigator &&
	typeof PushManager !== "undefined"
		? ((await navigator.serviceWorker.ready) as unknown as PushRegistration)
		: undefined;

const browserPermission = () => ({
	get: (): NotificationPermission =>
		typeof Notification === "undefined" ? "denied" : Notification.permission,
	request: async (): Promise<NotificationPermission> => Notification.requestPermission(),
});

/**
 * The page half of web push, with the transport injected: permission and pre-prompt, subscribing with the VAPID
 * key, saving through `api.save`, the denied state, and re-reading it when the user returns from the browser
 * settings. Pair it with `<PushPrompt {flow} />` and, in the service worker, `createPushWorker`.
 */
export function createPushFlow(options: PushFlowOptions): PushFlow {
	const { api } = options;
	const getRegistration = options.registration ?? browserRegistration;
	const permission = options.permission ?? browserPermission();

	let state = $state<PushState>("idle");
	let error = $state<unknown>(undefined);
	let supported = true;

	async function read(): Promise<void> {
		const registration = await getRegistration().catch(() => undefined);
		if (!registration) {
			supported = false;
			state = "unsupported";
			return;
		}
		supported = true;
		const granted = permission.get();
		if (granted === "denied") state = "denied";
		else if (granted === "granted" && (await registration.pushManager.getSubscription()))
			state = "subscribed";
		else state = "idle";
	}

	async function enable(): Promise<boolean> {
		if (!supported || state === "denied") return false;
		state = "subscribing";
		error = undefined;
		try {
			const registration = await getRegistration();
			if (!registration) {
				state = "unsupported";
				return false;
			}
			const answer = permission.get() === "granted" ? "granted" : await permission.request();
			if (answer !== "granted") {
				state = answer === "denied" ? "denied" : "idle";
				return false;
			}
			const subscription =
				(await registration.pushManager.getSubscription()) ??
				(await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: applicationServerKey(await api.publicKey()),
				}));
			await api.save(subscription.toJSON());
			state = "subscribed";
			return true;
		} catch (reason) {
			error = reason;
			state = "error";
			return false;
		}
	}

	async function disable(): Promise<void> {
		const registration = await getRegistration().catch(() => undefined);
		const subscription = await registration?.pushManager.getSubscription();
		if (subscription) {
			await api.remove?.(subscription.endpoint);
			await subscription.unsubscribe();
		}
		error = undefined;
		state = "idle";
	}

	const refresh = () => read();
	const onVisible = () => {
		if (document.visibilityState !== "hidden" && state !== "subscribing") void read();
	};
	if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
	const ready = read();

	return {
		get state() {
			return state;
		},
		get error() {
			return error;
		},
		ready,
		enable,
		disable,
		refresh,
		destroy: () => {
			if (typeof document !== "undefined")
				document.removeEventListener("visibilitychange", onVisible);
		},
	};
}
