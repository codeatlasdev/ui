// Vite plugin: the live examples of an .mdx page hydrate one screen before the reader gets to them. With Astro's default
// (`client:visible` fires on the first visible pixel) an example that takes its layout from its own width changed its
// height while it was being read (#2793).
import type { ViteUserConfig } from "astro";

type Plugin = Extract<NonNullable<ViteUserConfig["plugins"]>[number], { name: string }>;

const MARGIN = 'client:visible={{ rootMargin: "100% 0px" }}';

/** `client:visible` on a component of the page; code fences, prose and an island with its own margin stay as written. */
export function hydrateAhead(mdx: string): string {
	let fence = false;
	return mdx
		.split("\n")
		.map((line) => {
			if (/^\s*(```|~~~)/.test(line)) fence = !fence;
			if (fence || !/^\s*</.test(line)) return line;
			return line.replace(/ client:visible(?=[\s/>])/g, () => ` ${MARGIN}`);
		})
		.join("\n");
}

export function demosAhead(): Plugin {
	return {
		name: "ca-demos-ahead",
		enforce: "pre",
		transform: {
			filter: { id: /\.mdx(\?|$)/ },
			handler: (code) => ({ code: hydrateAhead(code), map: null }),
		},
	};
}
