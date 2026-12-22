import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { createPushFlow } = await import("../../src/lib/offline/push.svelte.js");

/**
 * #1111: the page half of push. The transport (`api`), the service worker registration and the permission
 * are injected, so every state is reachable without a browser.
 */
const KEY = Buffer.from(Array.from({ length: 65 }, (_, i) => i)).toString("base64url");

function setup(
	opts: {
		permission?: NotificationPermission;
		request?: NotificationPermission;
		subscribed?: boolean;
	} = {}
) {
	let permission: NotificationPermission = opts.permission ?? "default";
	let current: {
		endpoint: string;
		toJSON(): Record<string, unknown>;
		unsubscribe(): Promise<boolean>;
	} | null = opts.subscribed ? mk("https://push.test/existing") : null;
	const log: string[] = [];
	const saved: Record<string, unknown>[] = [];
	const asked: number[] = [];
	function mk(endpoint: string) {
		return {
			endpoint,
			toJSON: () => ({ endpoint, keys: { p256dh: "p", auth: "a" } }),
			async unsubscribe() {
				log.push(`unsubscribe:${endpoint}`);
				current = null;
				return true;
			},
		};
	}
	const subscribeCalls: { userVisibleOnly: boolean; applicationServerKey: unknown }[] = [];
	const flow = createPushFlow({
		api: {
			publicKey: () => KEY,
			save: async (s: Record<string, unknown>) => void (saved.push(s), log.push("save")),
			remove: async (endpoint: string) => void log.push(`remove:${endpoint}`),
		},
		registration: async () => ({
			pushManager: {
				getSubscription: async () => current,
				subscribe: async (o: { userVisibleOnly: boolean; applicationServerKey: BufferSource }) => {
					subscribeCalls.push(o);
					current = mk("https://push.test/new");
					return current;
				},
			},
		}),
		permission: {
			get: () => permission,
			request: async () => {
				asked.push(1);
				permission = opts.request ?? "granted";
				return permission;
			},
		},
	});
	return {
		flow,
		log,
		saved,
		asked,
		subscribeCalls,
		setPermission: (p: NotificationPermission) => (permission = p),
		current: () => current,
	};
}

const flows: { destroy(): void }[] = [];
afterEach(() => {
	for (const f of flows) f.destroy();
	flows.length = 0;
});
const make = (o?: Parameters<typeof setup>[0]) => {
	const s = setup(o);
	flows.push(s.flow);
	return s;
};

describe("createPushFlow states (#1111)", () => {
	it("starts idle while the permission is undecided: show the pre-prompt, ask nothing", async () => {
		const { flow, asked } = make();
		await flow.ready;
		expect(flow.state).toBe("idle");
		expect(asked).toEqual([]);
	});

	it("permission denied is its own state, without asking again", async () => {
		const { flow, asked } = make({ permission: "denied" });
		await flow.ready;
		expect(flow.state).toBe("denied");
		expect(await flow.enable()).toBe(false);
		expect(asked).toEqual([]);
		expect(flow.state).toBe("denied");
	});

	it("an existing subscription with permission granted reads as subscribed", async () => {
		const { flow } = make({ permission: "granted", subscribed: true });
		await flow.ready;
		expect(flow.state).toBe("subscribed");
	});

	it("is unsupported without a service worker registration", async () => {
		const flow = createPushFlow({
			api: { publicKey: () => KEY, save: async () => {} },
			registration: async () => undefined,
			permission: { get: () => "default", request: async () => "default" },
		});
		flows.push(flow);
		await flow.ready;
		expect(flow.state).toBe("unsupported");
		expect(await flow.enable()).toBe(false);
	});
});

describe("createPushFlow enable (#1111)", () => {
	it("asks, subscribes with the application key and saves the subscription", async () => {
		const { flow, saved, asked, subscribeCalls, log } = make();
		await flow.ready;
		expect(await flow.enable()).toBe(true);
		expect(asked).toEqual([1]);
		expect(subscribeCalls).toHaveLength(1);
		expect(subscribeCalls[0]?.userVisibleOnly).toBe(true);
		expect(subscribeCalls[0]?.applicationServerKey).toBeInstanceOf(Uint8Array);
		expect(saved).toEqual([
			{ endpoint: "https://push.test/new", keys: { p256dh: "p", auth: "a" } },
		]);
		expect(log).toEqual(["save"]);
		expect(flow.state).toBe("subscribed");
	});

	it("shows subscribing while it works", async () => {
		const { flow } = make();
		await flow.ready;
		const run = flow.enable();
		expect(flow.state).toBe("subscribing");
		await run;
	});

	it("a refusal at the prompt ends in denied, with nothing subscribed or saved", async () => {
		const { flow, saved, subscribeCalls } = make({ request: "denied" });
		await flow.ready;
		expect(await flow.enable()).toBe(false);
		expect(flow.state).toBe("denied");
		expect(saved).toEqual([]);
		expect(subscribeCalls).toEqual([]);
	});

	it("dismissing the prompt leaves the pre-prompt available", async () => {
		const { flow } = make({ request: "default" });
		await flow.ready;
		expect(await flow.enable()).toBe(false);
		expect(flow.state).toBe("idle");
	});

	it("a failing save is an error state that keeps the reason, and enable can run again", async () => {
		let fail = true;
		const flow = createPushFlow({
			api: {
				publicKey: () => KEY,
				save: async () => {
					if (fail) throw new Error("500");
				},
			},
			registration: async () => ({
				pushManager: {
					getSubscription: async () => null,
					subscribe: async () => ({
						endpoint: "e",
						toJSON: () => ({ endpoint: "e" }),
						unsubscribe: async () => true,
					}),
				},
			}),
			permission: { get: () => "granted", request: async () => "granted" },
		});
		flows.push(flow);
		await flow.ready;
		expect(await flow.enable()).toBe(false);
		expect(flow.state).toBe("error");
		expect((flow.error as Error).message).toBe("500");
		fail = false;
		expect(await flow.enable()).toBe(true);
		expect(flow.state).toBe("subscribed");
		expect(flow.error).toBeUndefined();
	});

	it("reuses an existing subscription instead of creating another", async () => {
		const { flow, saved, subscribeCalls } = make({ permission: "granted", subscribed: true });
		await flow.ready;
		expect(await flow.enable()).toBe(true);
		expect(subscribeCalls).toEqual([]);
		expect(saved).toEqual([
			{ endpoint: "https://push.test/existing", keys: { p256dh: "p", auth: "a" } },
		]);
	});
});

describe("createPushFlow: saving an existing subscription again (#2393)", () => {
	it("enable() calls save once, without asking for permission", async () => {
		const { flow, saved, asked, log } = make({ permission: "granted", subscribed: true });
		await flow.ready;
		expect(flow.state).toBe("subscribed");
		expect(log).toEqual([]);
		await flow.enable();
		expect(saved).toHaveLength(1);
		expect(asked).toEqual([]);
	});
});

describe("createPushFlow refresh and disable (#1111)", () => {
	it("refresh leaves denied when the user allows notifications in the browser settings", async () => {
		const { flow, setPermission } = make({ permission: "denied" });
		await flow.ready;
		setPermission("granted");
		await flow.refresh();
		expect(flow.state).toBe("idle");
	});

	it("refresh turns subscribed back to idle when the browser dropped the subscription", async () => {
		const { flow, current } = make({ permission: "granted", subscribed: true });
		await flow.ready;
		await current()?.unsubscribe();
		await flow.refresh();
		expect(flow.state).toBe("idle");
	});

	it("refresh runs when the tab becomes visible again", async () => {
		const { flow, setPermission } = make({ permission: "denied" });
		await flow.ready;
		setPermission("granted");
		document.dispatchEvent(new Event("visibilitychange"));
		await new Promise((r) => setTimeout(r, 0));
		expect(flow.state).toBe("idle");
	});

	it("disable unsubscribes, tells the server and goes back to idle", async () => {
		const { flow, log } = make({ permission: "granted", subscribed: true });
		await flow.ready;
		await flow.disable();
		expect(log).toEqual([
			"remove:https://push.test/existing",
			"unsubscribe:https://push.test/existing",
		]);
		expect(flow.state).toBe("idle");
	});

	it("destroy removes its listeners: a later visibility change changes nothing", async () => {
		const { flow, setPermission } = make({ permission: "denied" });
		await flow.ready;
		flow.destroy();
		setPermission("granted");
		document.dispatchEvent(new Event("visibilitychange"));
		await new Promise((r) => setTimeout(r, 0));
		expect(flow.state).toBe("denied");
	});
});
