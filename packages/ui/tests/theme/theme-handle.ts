import { caThemeHandle } from "../../src/lib/kit/theme-handle.js";

/** What `caThemeHandle` does to the page HTML of a SvelteKit response, with the real handle. */
export async function transformPage(
	html: string,
	opts?: Parameters<typeof caThemeHandle>[0],
	done = true
): Promise<string> {
	let out = "";
	const handle = caThemeHandle(opts) as unknown as (a: {
		event: unknown;
		resolve: (
			e: unknown,
			o: { transformPageChunk: (c: { html: string; done: boolean }) => string }
		) => unknown;
	}) => unknown;
	await handle({
		event: {},
		resolve: (_e, o) => {
			out = o.transformPageChunk({ html, done });
			return new Response();
		},
	});
	return out;
}
