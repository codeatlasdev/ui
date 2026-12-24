// The pages one run audits, from the address and the routes as typed (#2797).
import { toUrl } from "../dev-url.ts";
import { AuditSetupError } from "./types.ts";

export function resolveTargets(typed: string, routes: readonly string[] = []) {
	const url = toUrl(typed) ?? typed;
	let base: URL;
	try {
		base = new URL(url);
	} catch {
		throw new AuditSetupError(`not a URL: ${typed}`);
	}
	const targets = (routes.length ? routes : [base.pathname + base.search]).map((route) => {
		try {
			// A route with a port is an address typed without its scheme.
			const address = /^[\w.-]*:\d/.test(route) ? toUrl(route) : null;
			return { route, url: new URL(address ?? route, base).href };
		} catch {
			throw new AuditSetupError(`not a route: ${route}`);
		}
	});
	return { url, base, targets };
}
