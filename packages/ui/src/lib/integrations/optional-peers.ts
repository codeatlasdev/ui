/**
 * The entry points that import an optional peer on their own (`peerDependenciesMeta`): an app that imports
 * the entry must install the peer. One table for the Vite plugin (the build error), `codeatlas-ui doctor` and
 * `codeatlas-ui check`. Plain data, no Node, so every one of them can load it. The table of `AGENTS.md` ("Subpaths
 * with an optional peer") is the same list in prose; `tests/optional-peers.test.ts` keeps them equal.
 *
 * Not here: `canvas/layout` and `canvas/yjs` take the app's own `import()` of their engine, and `testing/detectors`
 * has no peer (only `testing` loads `axe-core`).
 */
export interface OptionalPeer {
	/** The import specifier, exactly: `@codeatlasdev/ui/charts`. */
	entry: string;
	/** The package the entry imports. */
	peer: string;
	/** What it enables, for the sentence of a finding. */
	feature: string;
}

export const OPTIONAL_PEERS: readonly OptionalPeer[] = [
	{ entry: "@codeatlasdev/ui/table", peer: "@tanstack/svelte-table", feature: "DataTable" },
	{ entry: "@codeatlasdev/ui/charts", peer: "echarts", feature: "charts" },
	{ entry: "@codeatlasdev/ui/code", peer: "shiki", feature: "CodeSnippet" },
	{ entry: "@codeatlasdev/ui/markdown", peer: "shiki", feature: "Markdown code blocks" },
	{ entry: "@codeatlasdev/ui/testing", peer: "axe-core", feature: "the testing helpers" },
];

/** The peer an import specifier needs, or undefined for an entry that needs none. */
export const peerOf = (specifier: string): OptionalPeer | undefined =>
	OPTIONAL_PEERS.find((p) => p.entry === specifier);

/** The command that installs a peer. */
export const installCommand = (peer: string): string => `bun add ${peer}`;

/** What the project lacks for a peer: `listed` when package.json already names it (the fix is then the install), and the command that fixes it. */
export interface PeerProblem {
	listed: boolean;
	fix: string;
}

/** What is wrong when a peer is missing: the import, the peer. The fix is {@link installCommand}, or the problem's own. */
export const missingPeerMessage = (
	{ entry, peer, feature }: OptionalPeer,
	listed = false
): string =>
	`\`${entry}\` (${feature}) needs the optional peer \`${peer}\`, which is ${listed ? "listed in package.json but not installed" : "not installed"}`;
