// What to do when nothing answers at an address a browser command was given (#2797).
import { devCommand } from "./optional-peers.ts";

const NO_ANSWER = /ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_ADDRESS|ERR_SSL|ECONNREFUSED/;

/** The start of the sentence, or undefined when `reason` is not about reaching `url`. */
const unreachable = (url: string, reason: string, cwd: string): string | undefined =>
	NO_ANSWER.test(reason)
		? `nothing answered at ${url}. Start the app (\`${devCommand(cwd)}\`) and use the address it prints`
		: undefined;

/** The line after an audit whose first unrendered route never got an answer. */
export function auditHint(
	routes: readonly { url: string; rendered: boolean; reason?: string }[],
	cwd: string
): string | undefined {
	for (const r of routes) {
		const hint = !r.rendered && unreachable(r.url, r.reason ?? "", cwd);
		if (hint) return `audit: ${hint}, then run \`codeatlas-ui audit ${r.url}\` again`;
	}
	return undefined;
}

/** What `compare` says when a page could not be read. */
export function compareFailure(e: unknown, urlA: string, cwd: string): string {
	const reason = e instanceof Error ? e.message.split("\n")[0] : String(e);
	const [url] = /https?:\/\/\S+/.exec(reason) ?? [urlA];
	const hint = unreachable(url, reason, cwd);
	return `compare: ${hint ? `${hint}, then run compare again` : reason}`;
}
