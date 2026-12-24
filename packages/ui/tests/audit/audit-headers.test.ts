import { describe, expect, it } from "bun:test";
import { onlyForOrigin } from "../../src/cli/audit/scoped-headers.ts";

// `--header "Authorization: …"` is for the audited app, not for every origin its pages load from.
type Sent = [string, Record<string, unknown>];

async function paused(url: string, headers: Record<string, string>) {
	const sent: Sent[] = [];
	let listener: (e: unknown) => void = () => {};
	const session = {
		send: async (method: string, params: Record<string, unknown> = {}) =>
			void sent.push([method, params]),
		on: (_: string, l: (e: unknown) => void) => void (listener = l),
	};
	await onlyForOrigin(
		{ newSession: async () => session },
		{ Authorization: "secret" },
		"http://app.test"
	);
	listener({ requestId: "1", request: { url, headers } });
	return sent.at(-1)?.[1] as { headers?: { name: string; value: string }[] };
}

describe("extra headers", () => {
	it("go to the audited origin", async () => {
		const r = await paused("http://app.test/a", { Accept: "*/*" });
		expect(r.headers).toContainEqual({ name: "Authorization", value: "secret" });
	});
	it("do not reach another origin", async () => {
		const r = await paused("http://cdn.test/a", { Accept: "*/*" });
		expect(r.headers).toBeUndefined();
	});
	it("are taken off a request redirected elsewhere", async () => {
		const r = await paused("http://cdn.test/a", { authorization: "secret", Accept: "*/*" });
		expect(r.headers).toEqual([{ name: "Accept", value: "*/*" }]);
	});
});
