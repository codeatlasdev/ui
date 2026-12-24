// A hash-mode CSP (`csp: { mode: "hash" }`, and every prerendered page under "auto") lists only SvelteKit's own inline
// scripts: the shell's stored-layout script has to be listed too, or the browser blocks it (#2852).

/** `'sha256-…'` of an inline script's text. */
export async function inlineHash(body: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
	return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
}

/**
 * The policy with `hash` beside the hashes its script directive already lists; unchanged without any (a nonce policy,
 * or `'unsafe-inline'`, which one added hash would switch off).
 */
export const allowHash = (policy: string, hash: string): string =>
	policy.replace(/(script-src(?:-elem)?\s)([^;"]*'sha256-)/g, `$1${hash} $2`);

/** The same for the policy of a prerendered page, a `<meta http-equiv>`. */
export const allowInMeta = (page: string, hash: string): string =>
	page.replace(/<meta http-equiv="content-security-policy" content="[^"]*"/i, (meta) =>
		allowHash(meta, hash)
	);
