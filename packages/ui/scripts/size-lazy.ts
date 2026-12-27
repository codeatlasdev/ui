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
	["lazy: side drag", "components/Sheet/side-drag.js", "*/side-drag.js"],
	["lazy: touch layer", "primitives/touch-layer.js", "*/touch-layer.js"],
	["lazy: page under a keyboard", "actions/keyboard-page.js", "*/keyboard-page.js"],
	["lazy: page after a keyboard", "actions/page-return.js", "*/page-return.js"],
	["lazy: iOS pane", "actions/ios-pane.js", "*/ios-pane.js"],
	["lazy: iOS keyboard", "actions/ios-keyboard.js", "*/ios-keyboard.js"],
	["lazy: settings cut warning", "components/AppSettings/cut-warn.js", "*/cut-warn.js"],
	["lazy: crash page", "components/CrashBoundary/CrashPage.svelte", "*/CrashPage.svelte"],
];

export const LAZY_CHUNKS = LAZY.map((l) => l[2]);

/** Every entry without the lazy chunks, then one entry per chunk. The runtime's (`bundled`) declares them itself. */
export const withLazy = (eager: Entry[]): Entry[] => [
	...eager.map((e) =>
		e.svelte === "bundled" ? e : { ...e, external: [...(e.external ?? []), ...LAZY_CHUNKS] }
	),
	// `export *` leaves the default (the component) out: named for a `.svelte` file.
	// A chunk that loads another one does not carry it either.
	...LAZY.map(([name, file, own]) => ({
		name,
		js: `export ${file.endsWith(".js") ? "*" : "{ default }"} from "./${file}";`,
		requires: file,
		external: LAZY_CHUNKS.filter((p) => p !== own),
	})),
];
