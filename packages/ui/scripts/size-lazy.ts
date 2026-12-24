import { type Entry } from "./size-lib.js";

/** Chunks a component loads when it needs them: outside the entry that carries the component, each counted alone. */
const LAZY: [name: string, file: string, pattern: string][] = [
	["lazy: sheet drag", "components/Sheet/dismiss-drag.js", "*/dismiss-drag.js"],
	[
		"lazy: shell More panel",
		"components/AppShell/BottomNavMoreDialog.svelte",
		"*/BottomNavMoreDialog.svelte",
	],
	[
		"lazy: panel resize",
		"components/AppShell/PanelResizeHandle.svelte",
		"*/PanelResizeHandle.svelte",
	],
	[
		"lazy: move to position",
		"components/SortableList/MoveToPosition.svelte",
		"*/MoveToPosition.svelte",
	],
	["lazy: iOS keyboard", "actions/ios-keyboard.js", "*/ios-keyboard.js"],
	["lazy: crash page", "components/CrashBoundary/CrashPage.svelte", "*/CrashPage.svelte"],
];

export const LAZY_CHUNKS = LAZY.map((l) => l[2]);

/** Every entry without the lazy chunks, then one entry per chunk. The runtime's (`bundled`) declares them itself. */
export const withLazy = (eager: Entry[]): Entry[] => [
	...eager.map((e) =>
		e.svelte === "bundled" ? e : { ...e, external: [...(e.external ?? []), ...LAZY_CHUNKS] }
	),
	// `export *` leaves the default (the component) out: named for a `.svelte` file.
	...LAZY.map(([name, file]) => ({
		name,
		js: `export ${file.endsWith(".js") ? "*" : "{ default }"} from "./${file}";`,
		requires: file,
	})),
];
