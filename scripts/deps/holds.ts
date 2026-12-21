/** A dependency that must stay under a version, and why. `.github/dependabot.yml` ignores the same ones (a test compares). */
export interface Hold {
	/** A package name, or a scope written `@scope/*`. */
	name: string;
	/** First version that may not be installed. */
	below: string;
	why: string;
}

export const HOLDS: Hold[] = [
	{
		name: "typescript",
		below: "7.0.0",
		why: "7 is the native compiler with no JS API; the manifest scripts, the CLI's migrate and svelte-package use it",
	},
	{
		name: "@luma.gl/*",
		below: "10.0.0",
		why: "deck.gl 9.4 needs luma.gl 9.4: a mixed install breaks the map overlay (#1876). Moves with deck.gl",
	},
	{
		name: "svelte",
		below: "5.60.0",
		why: "5.62 deprecates {@const}, class: and use: and the runtime grows past the size budget (#1914)",
	},
];

export const holdOf = (name: string, holds = HOLDS): Hold | undefined =>
	holds.find((h) =>
		h.name.endsWith("/*") ? name.startsWith(h.name.slice(0, -1)) : h.name === name
	);
