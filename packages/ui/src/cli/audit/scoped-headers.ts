// `--header` is for the app being audited. Chrome's own "extra headers" go to every origin a page loads from, so
// the header is added request by request over the DevTools protocol, which pauses each hop of a redirect.
import type { CdpSession } from "../cdp/connection.ts";
import { AuditSetupError } from "./types.ts";

interface Paused {
	requestId: string;
	request: { url: string; headers: Record<string, string> };
}

/** A page of either driver: `CdpPage` opens a session of its own, Playwright does on its context. */
interface SessionPage {
	newSession?(): Promise<CdpSession>;
	context?(): { newCDPSession(page: unknown): Promise<CdpSession> };
}

/** Sends `headers` with the requests of `page` to `origin` and with no other; a no-op without headers. */
export async function onlyForOrigin(
	page: object,
	headers: Record<string, string> | undefined,
	origin: string
): Promise<void> {
	if (!headers) return;
	const p = page as SessionPage;
	const session = p.newSession ? await p.newSession() : await p.context?.().newCDPSession(page);
	if (!session) throw new AuditSetupError("--header needs a Chromium browser");
	const extra = Object.entries(headers);
	const names = new Set(extra.map(([name]) => name.toLowerCase()));
	session.on("Fetch.requestPaused", ({ requestId, request }: Paused) => {
		const ours = URL.parse(request.url)?.origin === origin;
		const sent = Object.entries(request.headers);
		// Elsewhere, only what is ours comes off (a redirect carries it over): the page's own headers stay.
		const kept = sent.filter(([name, value]) =>
			ours
				? !names.has(name.toLowerCase())
				: !extra.some(([n, v]) => n.toLowerCase() === name.toLowerCase() && v === value)
		);
		const next = ours ? [...kept, ...extra] : kept;
		const changed = ours || kept.length < sent.length;
		session
			.send("Fetch.continueRequest", {
				requestId,
				...(changed ? { headers: next.map(([name, value]) => ({ name, value })) } : {}),
			})
			.catch(() => {}); // the page closed under the request
	});
	await session.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
}
