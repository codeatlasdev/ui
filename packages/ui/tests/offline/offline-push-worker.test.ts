import { afterEach, describe, expect, it, jest } from "bun:test";
import { followPushClicks } from "../../src/lib/offline/push-navigate.js";
import { resolveClickUrl } from "../../src/lib/offline/push-payload.js";
import { createPushWorker, type PushScope } from "../../src/lib/offline/push-worker.js";
import { globalStubs } from "../_helpers/stub-global.js";

/**
 * #1111: the service worker half of push. A fake worker scope records the listeners; `shown` collects the
 * notifications, `windows` the open tabs, `badge` what the Badging API was told.
 */
const ORIGIN = "https://app.test";
const globals = globalStubs();
afterEach(() => globals.restore());

type Handler = (event: unknown) => void;

interface FakeWindow {
	url: string;
	focused: boolean;
	navigated: string[];
	messages: unknown[];
	postMessage(message: unknown, transfer?: MessagePort[]): void;
	navigate(url: string): Promise<unknown>;
	focus(): Promise<unknown>;
}

function fakeWindow(
	url: string,
	opts: { navigateFails?: boolean; listens?: boolean } = {}
): FakeWindow {
	const w: FakeWindow = {
		url,
		focused: false,
		navigated: [],
		messages: [],
		postMessage(message, transfer) {
			w.messages.push(message);
			if (opts.listens) transfer?.[0]?.postMessage("ok");
		},
		async navigate(next) {
			if (opts.navigateFails) throw new TypeError("not controlled");
			w.navigated.push(next);
			return w;
		},
		async focus() {
			w.focused = true;
			return w;
		},
	};
	return w;
}

function fakeScope(windows: FakeWindow[] = []) {
	const handlers = new Map<string, Handler>();
	const shown: { title: string; options: Record<string, unknown> }[] = [];
	const opened: string[] = [];
	const subscribed: { userVisibleOnly: boolean; applicationServerKey: unknown }[] = [];
	const scope = {
		location: { origin: ORIGIN },
		registration: {
			showNotification: async (title: string, options: Record<string, unknown>) => {
				shown.push({ title, options });
			},
			pushManager: {
				subscribe: async (o: { userVisibleOnly: boolean; applicationServerKey: unknown }) => {
					subscribed.push(o);
					return {
						toJSON: () => ({ endpoint: "https://push.test/new", keys: { p256dh: "p", auth: "a" } }),
					};
				},
			},
		},
		clients: {
			matchAll: async () => windows,
			openWindow: async (url: string) => {
				opened.push(url);
				return null;
			},
		},
		addEventListener(type: string, fn: Handler) {
			handlers.set(type, fn);
		},
	};
	return { scope: scope as unknown as PushScope, handlers, shown, opened, subscribed };
}

async function fire(handlers: Map<string, Handler>, type: string, event: Record<string, unknown>) {
	let pending: Promise<unknown> = Promise.resolve();
	handlers.get(type)?.({ ...event, waitUntil: (p: Promise<unknown>) => (pending = p) });
	await pending;
}

const pushEvent = (payload: unknown) => ({
	data: {
		json: () => (typeof payload === "string" ? JSON.parse(payload) : payload),
		text: () => (typeof payload === "string" ? payload : JSON.stringify(payload)),
	},
});

function badgeNavigator() {
	const calls: (number | "clear")[] = [];
	globals.stub("navigator", {
		setAppBadge: async (n: number) => void calls.push(n),
		clearAppBadge: async () => void calls.push("clear"),
	});
	return calls;
}

describe("resolveClickUrl (#1111)", () => {
	const rules = ["/publicacao/", /^\/avisos(\/|$)/];

	it("lets a same-origin path through, with its query and hash", () => {
		expect(resolveClickUrl("/publicacao/x?tab=1#top", ORIGIN, rules)).toBe(
			"/publicacao/x?tab=1#top"
		);
		expect(resolveClickUrl(`${ORIGIN}/avisos`, ORIGIN, rules)).toBe("/avisos");
	});

	it("sends a path outside the allowlist to the root", () => {
		expect(resolveClickUrl("/admin/users", ORIGIN, rules)).toBe("/");
		expect(resolveClickUrl("/admin/users", ORIGIN, rules, "/home")).toBe("/home");
	});

	it("sends another origin, a script URL and junk to the root, even with no allowlist", () => {
		for (const bad of [
			"https://evil.test/avisos",
			"//evil.test/avisos",
			"/.//evil.test",
			"/.\\\\evil.test",
			"/%2e//evil.test",
			"/..//evil.test",
			"/.\t//evil.test",
			"/.\n\\\\evil.test",
			"javascript:alert(1)",
			"",
			undefined,
			42,
			{},
		]) {
			expect(resolveClickUrl(bad, ORIGIN, rules)).toBe("/");
			expect(resolveClickUrl(bad, ORIGIN)).toBe("/");
		}
	});

	it("without an allowlist every same-origin path is allowed", () => {
		expect(resolveClickUrl("/anywhere?x=1", ORIGIN)).toBe("/anywhere?x=1");
	});

	it("does not let a prefix match across a path segment trick", () => {
		expect(resolveClickUrl("/publicacao/../admin", ORIGIN, rules)).toBe("/");
	});
});

describe("createPushWorker push (#1111)", () => {
	it("shows the payload title, body, tag and the click target", async () => {
		const { scope, handlers, shown } = fakeScope();
		createPushWorker({ title: "AC Comercial", icon: "/icon-192.png", worker: scope });
		await fire(
			handlers,
			"push",
			pushEvent({
				title: "Nova venda",
				body: "Pedido 12",
				tag: "order",
				url: "/pedidos/12",
				icon: "/own.png",
			})
		);
		expect(shown).toHaveLength(1);
		expect(shown[0]?.title).toBe("Nova venda");
		expect(shown[0]?.options).toMatchObject({
			body: "Pedido 12",
			tag: "order",
			icon: "/own.png",
			data: { url: "/pedidos/12" },
		});
	});

	it("falls back to the configured title and the 192 px icon", async () => {
		const { scope, handlers, shown } = fakeScope();
		createPushWorker({ title: "AC Comercial", icon: "/icon-192.png", worker: scope });
		await fire(handlers, "push", pushEvent({ body: "Sem título" }));
		expect(shown[0]?.title).toBe("AC Comercial");
		expect(shown[0]?.options.icon).toBe("/icon-192.png");
	});

	it("puts the monochrome status bar icon in the notification's badge, never the count (#1829)", async () => {
		const { scope, handlers, shown } = fakeScope();
		createPushWorker({ title: "AC", statusIcon: "/badge-96.png", worker: scope });
		await fire(handlers, "push", pushEvent({ body: "x", badge: 3 }));
		expect(shown[0]?.options.badge).toBe("/badge-96.png");
		const plain = fakeScope();
		createPushWorker({ title: "AC", worker: plain.scope });
		await fire(plain.handlers, "push", pushEvent({ body: "x" }));
		expect(plain.shown[0]?.options).not.toHaveProperty("badge");
	});

	it("a plain text payload becomes the body, and an empty push still shows the title", async () => {
		const { scope, handlers, shown } = fakeScope();
		createPushWorker({ title: "App", worker: scope });
		await fire(handlers, "push", pushEvent("not json at all"));
		await fire(handlers, "push", {});
		expect(shown.map((s) => [s.title, s.options.body])).toEqual([
			["App", "not json at all"],
			["App", undefined],
		]);
	});

	it("sets the app badge from the count in the payload, and clears it at 0", async () => {
		const calls = badgeNavigator();
		const { scope, handlers } = fakeScope();
		createPushWorker({ title: "App", worker: scope });
		await fire(handlers, "push", pushEvent({ title: "x", badge: 7 }));
		await fire(handlers, "push", pushEvent({ title: "x", badge: 0 }));
		await fire(handlers, "push", pushEvent({ title: "no count" }));
		expect(calls).toEqual([7, "clear"]);
	});

	it("a badge failure never stops the notification", async () => {
		globals.stub("navigator", { setAppBadge: async () => Promise.reject(new Error("no")) });
		const { scope, handlers, shown } = fakeScope();
		createPushWorker({ title: "App", worker: scope });
		await fire(handlers, "push", pushEvent({ title: "x", badge: 3 }));
		expect(shown).toHaveLength(1);
	});
});

describe("createPushWorker notificationclick (#1111)", () => {
	const click = (url: unknown) => ({
		notification: {
			data: { url },
			close() {
				closed++;
			},
		},
	});
	let closed = 0;

	it("closes the notification and navigates an open tab, then focuses it", async () => {
		closed = 0;
		const tab = fakeWindow(`${ORIGIN}/login`);
		const { scope, handlers, opened } = fakeScope([tab]);
		createPushWorker({ title: "App", allow: ["/publicacao/"], worker: scope });
		await fire(handlers, "notificationclick", click("/publicacao/x"));
		expect(closed).toBe(1);
		expect(tab.navigated).toEqual([`${ORIGIN}/publicacao/x`]);
		expect(tab.focused).toBe(true);
		expect(opened).toEqual([]);
	});

	it("a URL outside the allowlist opens the root", async () => {
		const tab = fakeWindow(`${ORIGIN}/offline`);
		const { scope, handlers } = fakeScope([tab]);
		createPushWorker({ title: "App", allow: ["/publicacao/"], worker: scope });
		await fire(handlers, "notificationclick", click("https://evil.test/phish"));
		expect(tab.navigated).toEqual([`${ORIGIN}/`]);
	});

	it("opens a new window when the app has none", async () => {
		const { scope, handlers, opened } = fakeScope([]);
		createPushWorker({ title: "App", allow: ["/avisos"], worker: scope });
		await fire(handlers, "notificationclick", click("/avisos"));
		expect(opened).toEqual([`${ORIGIN}/avisos`]);
	});

	it("still focuses the tab when it cannot be navigated", async () => {
		const tab = fakeWindow(`${ORIGIN}/x`, { navigateFails: true });
		const { scope, handlers, opened } = fakeScope([tab]);
		createPushWorker({ title: "App", worker: scope });
		await fire(handlers, "notificationclick", click("/avisos"));
		expect(tab.focused).toBe(true);
		expect(opened).toEqual([]);
	});
});

describe('createPushWorker click: "message" (#2336)', () => {
	const click = (url: unknown) => ({ notification: { data: { url }, close() {} } });
	const setup = (tabs: FakeWindow[]) => {
		const fake = fakeScope(tabs);
		createPushWorker({ title: "App", click: "message", allow: ["/avisos"], worker: fake.scope });
		return fake;
	};

	it("focuses the open window and posts the URL once, without reloading it", async () => {
		const tab = fakeWindow(`${ORIGIN}/x`, { listens: true });
		const { handlers, opened } = setup([tab]);
		await fire(handlers, "notificationclick", click("/avisos"));
		expect(tab.messages).toEqual([{ type: "navigate", url: `${ORIGIN}/avisos` }]);
		expect(tab.focused).toBe(true);
		expect(tab.navigated).toEqual([]);
		expect(opened).toEqual([]);
	});

	it("posts the root for a disallowed URL", async () => {
		const tab = fakeWindow(`${ORIGIN}/x`, { listens: true });
		const { handlers } = setup([tab]);
		await fire(handlers, "notificationclick", click("https://evil.test/phish"));
		expect(tab.messages).toEqual([{ type: "navigate", url: `${ORIGIN}/` }]);
	});

	it("opens a window when the app has none", async () => {
		const { handlers, opened } = setup([]);
		await fire(handlers, "notificationclick", click("/avisos"));
		expect(opened).toEqual([`${ORIGIN}/avisos`]);
	});

	it("navigates a window whose page never answers", async () => {
		jest.useFakeTimers();
		try {
			const tab = fakeWindow(`${ORIGIN}/x`);
			const { handlers } = setup([tab]);
			const done = fire(handlers, "notificationclick", click("/avisos"));
			for (let i = 0; i < 20; i++) await Promise.resolve();
			jest.advanceTimersByTime(2000);
			await done;
			expect(tab.navigated).toEqual([`${ORIGIN}/avisos`]);
		} finally {
			jest.useRealTimers();
		}
	});

	it("followPushClicks routes the path, answers the worker and stops", () => {
		const container = Object.assign(new EventTarget(), { startMessages() {} });
		globals.stub("navigator", { serviceWorker: container });
		globals.stub("location", { origin: ORIGIN });
		const went: string[] = [];
		const answers: unknown[] = [];
		const stop = followPushClicks((url) => went.push(url));
		const post = () => {
			const event = new Event("message");
			Object.assign(event, {
				data: { type: "navigate", url: `${ORIGIN}/avisos?id=1#c` },
				ports: [{ postMessage: (m: unknown) => answers.push(m) }],
			});
			container.dispatchEvent(event);
		};
		post();
		stop();
		post();
		expect(went).toEqual(["/avisos?id=1#c"]);
		expect(answers).toHaveLength(1);
	});
});

describe("createPushWorker declarative payload (#2397)", () => {
	const declarative = (navigate: string) => ({
		web_push: 8030,
		notification: { title: "New reply", body: "Open it", navigate, lang: "en", silent: true },
		app_badge: "3",
	});
	const clickFirst = async (navigate: string) => {
		const calls = badgeNavigator();
		const tab = fakeWindow(`${ORIGIN}/x`);
		const { scope, handlers, shown } = fakeScope([tab]);
		createPushWorker({ title: "App", worker: scope });
		await fire(handlers, "push", pushEvent(declarative(navigate)));
		await fire(handlers, "notificationclick", {
			notification: { data: shown[0]?.options.data, close() {} },
		});
		return { calls, tab, shown };
	};

	it("shows its title and body, sets the badge and opens its URL", async () => {
		const { calls, tab, shown } = await clickFirst(`${ORIGIN}/inbox`);
		expect(shown[0]?.title).toBe("New reply");
		expect(shown[0]?.options).toMatchObject({ body: "Open it", lang: "en", silent: true });
		expect(calls).toEqual([3]);
		expect(tab.navigated).toEqual([`${ORIGIN}/inbox`]);
	});

	it("a cross-origin navigate opens the root", async () => {
		const { tab } = await clickFirst("https://evil.test/phish");
		expect(tab.navigated).toEqual([`${ORIGIN}/`]);
	});
});

describe("createPushWorker pushsubscriptionchange (#1111)", () => {
	const key = Buffer.from(Array.from({ length: 65 }, (_, i) => i)).toString("base64url");

	it("subscribes again with the same key and hands the new subscription to api.save", async () => {
		const saved: unknown[] = [];
		const { scope, handlers, subscribed } = fakeScope();
		createPushWorker({
			title: "App",
			worker: scope,
			api: { publicKey: () => key, save: async (s) => void saved.push(s) },
		});
		const oldKey = new Uint8Array([1, 2, 3]).buffer;
		await fire(handlers, "pushsubscriptionchange", {
			oldSubscription: { options: { applicationServerKey: oldKey } },
		});
		expect(subscribed).toEqual([{ userVisibleOnly: true, applicationServerKey: oldKey }]);
		expect(saved).toEqual([
			{ endpoint: "https://push.test/new", keys: { p256dh: "p", auth: "a" } },
		]);
	});

	it("falls back to api.publicKey when the old subscription is gone", async () => {
		const { scope, handlers, subscribed } = fakeScope();
		createPushWorker({
			title: "App",
			worker: scope,
			api: { publicKey: async () => key, save: async () => {} },
		});
		await fire(handlers, "pushsubscriptionchange", {});
		expect(subscribed).toHaveLength(1);
		expect(subscribed[0]?.applicationServerKey).toBeInstanceOf(Uint8Array);
	});

	it("uses the browser's new subscription without subscribing again", async () => {
		const saved: unknown[] = [];
		const { scope, handlers, subscribed } = fakeScope();
		createPushWorker({
			title: "App",
			worker: scope,
			api: { publicKey: () => key, save: async (s) => void saved.push(s) },
		});
		await fire(handlers, "pushsubscriptionchange", {
			newSubscription: { toJSON: () => ({ endpoint: "https://push.test/browser" }) },
		});
		expect(subscribed).toEqual([]);
		expect(saved).toEqual([{ endpoint: "https://push.test/browser" }]);
	});

	it("registers no handler when there is no api to tell", () => {
		const { scope, handlers } = fakeScope();
		createPushWorker({ title: "App", worker: scope });
		expect(handlers.has("pushsubscriptionchange")).toBe(false);
	});
});

describe("followPushClicks", () => {
	it("never hands the router a path it would read as another site", () => {
		let listener = (_: unknown) => {};
		globals.stub("location", { origin: ORIGIN });
		globals.stub("navigator", {
			serviceWorker: {
				addEventListener: (_: string, fn: typeof listener) => (listener = fn),
				removeEventListener() {},
				startMessages() {},
			},
		});
		const went: string[] = [];
		followPushClicks((url) => went.push(url));
		listener({ data: { type: "navigate", url: `${ORIGIN}//evil.test/x` }, ports: [] });
		expect(new URL(went[0] as string, ORIGIN).origin).toBe(ORIGIN);
	});
});
