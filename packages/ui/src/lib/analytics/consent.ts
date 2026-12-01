// ─── Consent: denied until the visitor chooses, remembered after ─────────────
import { storageGet, storageRemove, storageSet } from "../utils/local-storage.js";

export type ConsentCategory = "analytics" | "marketing";
export type ConsentChoices = Record<ConsentCategory, boolean>;

/** The four Consent Mode v2 signals. */
export interface ConsentSignals {
	analytics_storage: "granted" | "denied";
	ad_storage: "granted" | "denied";
	ad_user_data: "granted" | "denied";
	ad_personalization: "granted" | "denied";
}

export interface ConsentOptions {
	/** `localStorage` key of the choice. @default "ca-consent" */
	storageKey?: string;
	/** Bump it when the purposes change: everyone is asked again. @default 1 */
	version?: number;
}

export interface Consent {
	/** What is allowed now: everything `false` until the visitor decides. A new object on each change. */
	readonly choices: Readonly<ConsentChoices>;
	/** `true` once the visitor chose (or a stored choice of this `version` was found). */
	readonly decided: boolean;
	has(category: ConsentCategory): boolean;
	/** Allows every category. */
	accept(): void;
	/** Denies every category (still a decision: the banner stays away). */
	reject(): void;
	/** Sets some categories and denies the rest that were never allowed. */
	save(choices: Partial<ConsentChoices>): void;
	/** Withdraws the choice: everything denied, the banner can ask again. */
	reset(): void;
	/** Called after each change, not on subscribe. Returns the unsubscribe. */
	subscribe(fn: (choices: Readonly<ConsentChoices>) => void): () => void;
}

const DENIED: ConsentChoices = { analytics: false, marketing: false };
const grant = (on: boolean) => (on ? "granted" : "denied");

/** Consent Mode v2 signals for `choices`: analytics drives `analytics_storage`, marketing the three ad signals. */
export function consentSignals(choices: Readonly<ConsentChoices>): ConsentSignals {
	return {
		analytics_storage: grant(choices.analytics),
		ad_storage: grant(choices.marketing),
		ad_user_data: grant(choices.marketing),
		ad_personalization: grant(choices.marketing),
	};
}

interface Stored {
	version: number;
	choices: ConsentChoices;
}

const valid = (s: unknown, version: number): s is Stored => {
	const c = (s as Stored | null)?.choices;
	return (
		(s as Stored | null)?.version === version &&
		typeof c?.analytics === "boolean" &&
		typeof c?.marketing === "boolean"
	);
};

/**
 * The visitor's consent. Nothing is allowed until they choose; the choice persists in `localStorage`
 * (in memory where storage is blocked, and denied on the server), so the banner does not return.
 */
export function createConsent(o: ConsentOptions = {}): Consent {
	const key = o.storageKey ?? "ca-consent";
	const version = o.version ?? 1;
	const stored = storageGet<unknown>(key, null);
	let decided = valid(stored, version);
	let choices: ConsentChoices = decided ? { ...(stored as Stored).choices } : { ...DENIED };
	const listeners = new Set<(c: Readonly<ConsentChoices>) => void>();

	const commit = (next: ConsentChoices, isDecided: boolean) => {
		choices = next;
		decided = isDecided;
		if (isDecided) storageSet<Stored>(key, { version, choices });
		else storageRemove(key);
		for (const fn of listeners) fn(choices);
	};

	return {
		get choices() {
			return choices;
		},
		get decided() {
			return decided;
		},
		has: (category) => choices[category],
		accept: () => commit({ analytics: true, marketing: true }, true),
		reject: () => commit({ ...DENIED }, true),
		save: (c) =>
			commit(
				{
					analytics: c.analytics ?? choices.analytics,
					marketing: c.marketing ?? choices.marketing,
				},
				true
			),
		reset: () => commit({ ...DENIED }, false),
		subscribe(fn) {
			listeners.add(fn);
			return () => void listeners.delete(fn);
		},
	};
}
