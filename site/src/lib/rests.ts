// Rest targets of every component, from the package manifest the site build already requires (#1066). Not a scan of the
// package source: this module is bundled, and a path resolved from it pointed into the build output, so production
// pages lost the line while `astro dev` showed it. An empty map fails the build instead.
import manifest from "@codeatlasdev/ui/components.json";

export const RESTS: ReadonlyMap<string, readonly string[]> = new Map(
	manifest.components.flatMap((c: { name: string; rest?: string[] | null }) =>
		c.rest ? [[c.name, c.rest] as const] : []
	)
);

if (RESTS.size === 0)
	throw new Error(
		"rests: no component in @codeatlasdev/ui/components.json has a rest target; rebuild the package"
	);
