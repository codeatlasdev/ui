/** The budgets of `./chat`: what an app loads with it, then each part it loads on first use. */
import { type Entry, subpath } from "./size-lib.js";

/** A subpath whose optional peers, or parts loaded later, are left out. */
export const peers = (name: string, file: string, external: string[]): Entry => ({
	...subpath(name, file),
	external,
});

/** The parts that load on first use: left out of what imports them, each measured on its own. */
const CHAT_PARTS = [
	"ThreadPanel",
	"Find",
	"TurnEditor",
	"ApprovalFields",
	"ImageViewer",
	"ResultPanel",
	"UndoOffer",
	"WindowBody",
];
const LAZY_CHAT = CHAT_PARTS.map((name) => `*/${name}.svelte`);

export const CHAT_ENTRIES: Entry[] = [
	// What an app loads with the chat; the parts it loads on first use are the entries below.
	peers("./chat", "chat/index.js", [
		"shiki",
		...LAZY_CHAT,
		"*/attachments.js",
		"*/history-store.js",
	]),
	subpath("./chat: part, attachments", "chat/attachments.js"),
	subpath("./chat: part, history", "chat/history-store.js"),
	...CHAT_PARTS.map((name): Entry => ({
		name: `./chat: part, ${name}`,
		js: `export { default } from "./chat/view/lazy/${name}.svelte";`,
		requires: `chat/view/lazy/${name}.svelte`,
		external: ["shiki"],
	})),
	subpath("./chat/testing", "chat/testing/index.js"),
	// What a page pays before a view is on screen: the runtime alone, and the closed window's button.
	{
		name: "./chat: createAgentChat only",
		js: 'export { createAgentChat } from "./chat/index.js";',
		requires: "chat/index.js",
		// Unused here, but bundled in one file they make esbuild wrap every module they share: bytes no app loads.
		external: [...LAZY_CHAT, "*/history-store.js"],
	},
	{
		name: "./chat: closed AgentWindow",
		js: 'export { default } from "./chat/AgentWindow.svelte";',
		requires: "chat/AgentWindow.svelte",
		external: [...LAZY_CHAT],
	},
];
