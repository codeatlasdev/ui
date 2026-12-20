// ─── Typed events, sent only with consent ────────────────────────────────────
import { type Consent, type ConsentSignals, consentSignals } from "./consent.js";
import { findPii } from "./pii.js";

/** Where events and consent updates go. */
export interface AnalyticsTransport {
	event(name: string, params: Record<string, unknown>): void;
	consent(signals: ConsentSignals): void;
}

type DataLayerWindow = { dataLayer?: unknown[] };

/** Google Tag Manager / gtag.js: events as `{ event, ...params }`, consent as `gtag("consent", "update", signals)`. */
export function dataLayerTransport(
	win: DataLayerWindow = globalThis as DataLayerWindow
): AnalyticsTransport {
	const layer = () => {
		win.dataLayer ??= [];
		return win.dataLayer;
	};
	return {
		event: (event, params) => void layer().push({ event, ...params }),
		// gtag.js only accepts the `arguments` object, not an array.
		consent: (signals) =>
			void (function (..._: unknown[]) {
				// oxlint-disable-next-line eslint/prefer-rest-params -- the dataLayer protocol needs the Arguments object
				layer().push(arguments);
			})("consent", "update", signals),
	};
}

/** What `track` did. Anything but `"sent"` means the event went nowhere. */
export type TrackResult = "sent" | "no-consent" | "unknown-event" | "unknown-param" | "pii";

export interface AnalyticsDrop {
	reason: Exclude<TrackResult, "sent">;
	name: string;
	/** The param (`"items.0.note"`) behind `pii` and `unknown-param`. */
	detail?: string;
}

/** `name -> allowed param names`. */
export type AnalyticsEvents = Record<string, readonly string[]>;

export interface AnalyticsOptions<E extends AnalyticsEvents> {
	consent: Consent;
	/** The contract: every event and the params it may carry. `{ purchase: ["value", "currency", "items"] }` */
	events: E;
	/** @default `dataLayerTransport()` */
	transport?: AnalyticsTransport;
	/** Called for every event that was not sent: log it in development, count it in a test. */
	ondrop?: (drop: AnalyticsDrop) => void;
}

export interface Analytics<E extends AnalyticsEvents> {
	/**
	 * Sends `name` when analytics is allowed, the event and its params are in the contract and no param
	 * carries personal data. Otherwise nothing is sent and the reason comes back (and goes to `ondrop`).
	 */
	track<N extends keyof E & string>(
		name: N,
		params?: { [P in E[N][number]]?: unknown }
	): TrackResult;
}

/**
 * Events from a fixed contract, sent only while `consent` allows analytics, never with an email or phone.
 * Every consent change is forwarded to the transport as Consent Mode v2 signals.
 */
export function createAnalytics<const E extends AnalyticsEvents>(
	o: AnalyticsOptions<E>
): Analytics<E> {
	const transport = o.transport ?? dataLayerTransport();
	o.consent.subscribe((choices) => transport.consent(consentSignals(choices)));
	return {
		track(name, params = {}) {
			const drop = (reason: AnalyticsDrop["reason"], detail?: string): TrackResult => {
				o.ondrop?.(detail === undefined ? { reason, name } : { reason, name, detail });
				return reason;
			};
			if (!o.consent.has("analytics")) return drop("no-consent");
			const allowed = o.events[name];
			if (!allowed) return drop("unknown-event");
			const extra = Object.keys(params).find((k) => !allowed.includes(k));
			if (extra !== undefined) return drop("unknown-param", extra);
			const pii = findPii(params);
			if (pii !== undefined) return drop("pii", pii);
			transport.event(name, params);
			return "sent";
		},
	};
}
