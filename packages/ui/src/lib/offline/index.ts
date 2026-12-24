// @codeatlasdev/ui/offline: the page half of an offline-capable app (release watcher, update notice, connection
// banner, outbox, resilient event and chat streams). The service worker half is `@codeatlasdev/ui/offline/worker`, a
// separate entry so the worker bundle never loads Svelte.

export { default as ConnectionStatus } from "./ConnectionStatus.svelte";
export type {
	ChatStream,
	ChatStreamEnd,
	ChatStreamError,
	ChatStreamOptions,
} from "./chat-stream.js";
export { createChatStream } from "./chat-stream.js";
export type {
	EventStream,
	EventStreamError,
	EventStreamMessage,
	EventStreamOptions,
	EventStreamState,
} from "./event-stream.js";
export { createEventStream } from "./event-stream.js";
export type { Outbox, OutboxItem, OutboxOptions } from "./outbox.svelte.js";
export { createOutbox } from "./outbox.svelte.js";
export { default as PushPrompt } from "./PushPrompt.svelte";
export { followPushClicks } from "./push-navigate.js";
export type {
	PushApi,
	PushFlow,
	PushFlowOptions,
	PushRegistration,
	PushState,
} from "./push.svelte.js";
export { createPushFlow } from "./push.svelte.js";
export type {
	AutoApply,
	ChunkRecoveryOptions,
	ReleaseWatch,
	ReleaseWatchOptions,
} from "./release.svelte.js";
export {
	claimChunkReload,
	clearFormDirty,
	isChunkLoadError,
	isFormDirty,
	recoverFromChunkErrors,
	releaseWatch,
} from "./release.svelte.js";
export { default as SendState } from "./SendState.svelte";
export type { UseEventStreamOptions } from "./use-event-stream.svelte.js";
export { useEventStream } from "./use-event-stream.svelte.js";
export { default as UpdateNotice } from "./UpdateNotice.svelte";
