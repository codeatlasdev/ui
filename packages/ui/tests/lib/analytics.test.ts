import { beforeEach, describe, expect, it } from "bun:test";
import {
	consentBootstrap,
	consentSignals,
	createAnalytics,
	createConsent,
	dataLayerTransport,
	findPii,
} from "../../src/lib/analytics/index.js";

/** A `localStorage` that keeps what is written, like a browser tab does between page loads. */
class Store {
	data = new Map<string, string>();
	getItem = (k: string) => this.data.get(k) ?? null;
	setItem = (k: string, v: string) => void this.data.set(k, String(v));
	removeItem = (k: string) => void this.data.delete(k);
}
const g = globalThis as unknown as { localStorage?: Store };
let store: Store;
beforeEach(() => {
	store = new Store();
	g.localStorage = store;
});

describe("createConsent", () => {
	it("denies every category before the user chooses", () => {
		const c = createConsent();
		expect(c.decided).toBe(false);
		expect(c.choices).toEqual({ analytics: false, marketing: false });
		expect(c.has("analytics")).toBe(false);
		expect(consentSignals(c.choices)).toEqual({
			analytics_storage: "denied",
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
		});
	});

	it("accept, reject and save decide, and notify subscribers once each", () => {
		const c = createConsent();
		const seen: unknown[] = [];
		c.subscribe((s: unknown) => seen.push(s));
		c.accept();
		expect(c.choices).toEqual({ analytics: true, marketing: true });
		expect(c.decided).toBe(true);
		c.save({ marketing: false });
		expect(c.choices).toEqual({ analytics: true, marketing: false });
		c.reject();
		expect(c.choices).toEqual({ analytics: false, marketing: false });
		expect(c.decided).toBe(true);
		expect(seen).toHaveLength(3);
	});

	it("maps the choices to Consent Mode v2 signals", () => {
		expect(consentSignals({ analytics: true, marketing: false })).toEqual({
			analytics_storage: "granted",
			ad_storage: "denied",
			ad_user_data: "denied",
			ad_personalization: "denied",
		});
		expect(consentSignals({ analytics: false, marketing: true })).toMatchObject({
			analytics_storage: "denied",
			ad_storage: "granted",
			ad_user_data: "granted",
			ad_personalization: "granted",
		});
	});

	it("persists the choice: a new instance starts decided and the banner does not come back", () => {
		createConsent().save({ analytics: true });
		const again = createConsent();
		expect(again.decided).toBe(true);
		expect(again.choices).toEqual({ analytics: true, marketing: false });
	});

	it("asks again when the version changes, and reset withdraws the choice", () => {
		createConsent({ version: 1 }).accept();
		expect(createConsent({ version: 2 }).decided).toBe(false);
		const c = createConsent({ version: 1 });
		expect(c.decided).toBe(true);
		c.reset();
		expect(c.decided).toBe(false);
		expect(c.choices).toEqual({ analytics: false, marketing: false });
		expect(createConsent({ version: 1 }).decided).toBe(false);
	});

	it("ignores a corrupt or tampered stored value", () => {
		store.setItem("ca-consent", "{not json");
		expect(createConsent().decided).toBe(false);
		store.setItem("ca-consent", JSON.stringify({ version: 1, choices: { analytics: "yes" } }));
		expect(createConsent().choices.analytics).toBe(false);
	});

	it("keeps the choice in memory where storage is blocked, and denies on the server", () => {
		g.localStorage = undefined;
		const c = createConsent();
		expect(c.decided).toBe(false);
		c.accept();
		expect(c.has("analytics")).toBe(true);
	});

	it("uses its own storage key", () => {
		createConsent({ storageKey: "my-consent" }).accept();
		expect(store.data.has("my-consent")).toBe(true);
		expect(store.data.has("ca-consent")).toBe(false);
	});
});

describe("findPii", () => {
	it.each([
		["a@b.co"],
		["contato: ana.silva+x@empresa.com.br"],
		["(11) 99999-8888"],
		["11999998888"],
		["+55 11 99999-8888"],
		["+1 415-555-0132"],
		["123.456.789-09"],
		["12.345.678/0001-95"],
	])("finds PII in %p", (v) => {
		expect(findPii(v)).toBeDefined();
	});

	it.each([
		["SKU-123456"],
		["Camiseta preta M"],
		["2026-11-30"],
		["R$ 1.299,90"],
		["order 8841"],
		[42],
		[true],
		[null],
	])("lets %p through", (v) => {
		expect(findPii(v)).toBeUndefined();
	});

	it("walks objects and arrays and names the path", () => {
		expect(findPii({ items: [{ sku: "A1" }, { note: "ligue 11 99999-8888" }] })).toBe(
			"items.1.note"
		);
	});

	it("flags a PII-named key whatever the value", () => {
		expect(findPii({ email: "x" })).toBe("email");
		expect(findPii({ user: { Telefone: 1 } })).toBe("user.Telefone");
		expect(findPii({ cpf: "x" })).toBe("cpf");
	});
});

describe("createAnalytics", () => {
	const events = { purchase: ["value", "currency", "items"], signup: ["method"] } as const;
	function setup(consentOpts?: Parameters<typeof createConsent>[0]) {
		const consent = createConsent(consentOpts);
		const sent: { name: string; params: unknown }[] = [];
		const signals: unknown[] = [];
		const dropped: unknown[] = [];
		const analytics = createAnalytics({
			consent,
			events,
			transport: {
				event: (name, params) => sent.push({ name, params }),
				consent: (s) => signals.push(s),
			},
			ondrop: (d) => dropped.push(d),
		});
		return { consent, analytics, sent, signals, dropped };
	}

	it("sends nothing before the choice", () => {
		const { analytics, sent, dropped } = setup();
		expect(analytics.track("signup", { method: "email" })).toBe("no-consent");
		expect(sent).toEqual([]);
		expect(dropped).toEqual([{ reason: "no-consent", name: "signup" }]);
	});

	it("sends after analytics is granted, not when only marketing is", () => {
		const { consent, analytics, sent } = setup();
		consent.save({ marketing: true });
		expect(analytics.track("signup", { method: "email" })).toBe("no-consent");
		consent.save({ analytics: true });
		expect(analytics.track("signup", { method: "email" })).toBe("sent");
		expect(sent).toEqual([{ name: "signup", params: { method: "email" } }]);
	});

	it("stops sending the moment the choice is withdrawn", () => {
		const { consent, analytics, sent } = setup();
		consent.accept();
		analytics.track("signup", { method: "a" });
		consent.reset();
		expect(analytics.track("signup", { method: "b" })).toBe("no-consent");
		expect(sent).toHaveLength(1);
	});

	it("blocks an event whose params carry an email or a phone", () => {
		const { consent, analytics, sent, dropped } = setup();
		consent.accept();
		expect(analytics.track("signup", { method: "ana@x.com" })).toBe("pii");
		expect(
			analytics.track("purchase", { value: 10, items: [{ note: "(11) 99999-8888" }] } as never)
		).toBe("pii");
		expect(sent).toEqual([]);
		expect(dropped).toEqual([
			{ reason: "pii", name: "signup", detail: "method" },
			{ reason: "pii", name: "purchase", detail: "items.0.note" },
		]);
	});

	it("rejects events and params that are not in the contract", () => {
		const { consent, analytics, sent } = setup();
		consent.accept();
		expect(analytics.track("refund" as never, {} as never)).toBe("unknown-event");
		expect(analytics.track("signup", { method: "a", extra: 1 } as never)).toBe("unknown-param");
		expect(sent).toEqual([]);
	});

	it("pushes the consent signals to the transport on every change", () => {
		const { consent, signals } = setup();
		consent.save({ analytics: true });
		consent.reset();
		expect(signals).toEqual([
			{
				analytics_storage: "granted",
				ad_storage: "denied",
				ad_user_data: "denied",
				ad_personalization: "denied",
			},
			{
				analytics_storage: "denied",
				ad_storage: "denied",
				ad_user_data: "denied",
				ad_personalization: "denied",
			},
		]);
	});
});

describe("dataLayerTransport", () => {
	it("pushes events and gtag consent commands to window.dataLayer", () => {
		const win = { dataLayer: [] as unknown[] };
		const t = dataLayerTransport(win as never);
		t.event("signup", { method: "email" });
		t.consent({ analytics_storage: "granted" } as never);
		expect(win.dataLayer[0]).toEqual({ event: "signup", method: "email" });
		expect(Array.from(win.dataLayer[1] as ArrayLike<unknown>)).toEqual([
			"consent",
			"update",
			{ analytics_storage: "granted" },
		]);
	});
});

describe("consentBootstrap", () => {
	const run = (script: string, ls: Store) => {
		const win = { dataLayer: undefined as unknown[] | undefined };
		new Function("window", "localStorage", script)(win, ls);
		return (win.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));
	};

	it("denies everything by default, before any tag loads", () => {
		const out = run(consentBootstrap(), new Store());
		expect(out).toEqual([
			[
				"consent",
				"default",
				{
					analytics_storage: "denied",
					ad_storage: "denied",
					ad_user_data: "denied",
					ad_personalization: "denied",
					wait_for_update: 500,
				},
			],
		]);
	});

	it("applies a stored choice right after the default, so a returning visitor is never denied by a race", () => {
		createConsent().save({ analytics: true });
		const out = run(consentBootstrap(), store);
		expect(out.map((c) => c.slice(0, 2))).toEqual([
			["consent", "default"],
			["consent", "update"],
		]);
		expect(out[1]?.[2]).toMatchObject({ analytics_storage: "granted", ad_storage: "denied" });
	});

	it("ignores a stored choice of another version", () => {
		createConsent({ version: 1 }).accept();
		expect(run(consentBootstrap({ version: 2 }), store)).toHaveLength(1);
	});
});

describe("findPii: credentials and encoded forms", () => {
	it.each(["/users/ana%40x.com", "bearer abc", "/reset?token=abc", "4111 1111 1111 1111 12/28"])(
		"flags %s",
		(v) => {
			expect(findPii({ v })).toBe("v");
		}
	);
	it("flags a password by its key", () => {
		expect(findPii({ password: "x" })).toBe("password");
	});
	it("takes time in proportion to the text", () => {
		const started = performance.now();
		for (const v of ["a".repeat(60_000), "a@".repeat(30_000), `x@${"a.".repeat(30_000)} `])
			findPii(v);
		expect(performance.now() - started).toBeLessThan(1000);
	});
});
