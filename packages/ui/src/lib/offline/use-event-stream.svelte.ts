// `createEventStream` tied to a component: closed on destroy, reopened when the connection changes.

import { untrack } from "svelte";
import {
	createEventStream,
	type EventStreamMessage,
	type EventStreamOptions,
	type EventStreamState,
} from "./event-stream.js";

export interface UseEventStreamOptions extends Omit<EventStreamOptions, "onEvent"> {
	/** Handlers by `event:` name (`"message"` when the server sent none). Each gets the `data` text. */
	events?: Record<string, (data: string, message: EventStreamMessage) => void>;
	/** Every event, whatever its name. */
	onEvent?: EventStreamOptions["onEvent"];
	/** `false` keeps the connection closed. @default true */
	enabled?: boolean;
}

/**
 * Server-sent events for a component: reconnects like `createEventStream`, closes on destroy and reopens when
 * `url`, `enabled`, `credentials` or `cursor` change. Handlers may change freely. Call during component init.
 *
 *   const live = useEventStream(() => ({ url: "/api/live", events: { updated: () => reload() } }));
 *   live.connected
 */
export function useEventStream(options: () => UseEventStreamOptions) {
	let state = $state<EventStreamState>("closed");
	const url = $derived(String(options().url));
	const enabled = $derived(options().enabled ?? true);
	const credentials = $derived(options().credentials);
	const cursor = $derived(options().cursor);

	$effect(() => {
		if (!enabled) return;
		const target = url;
		const from = cursor;
		const send = credentials;
		// Handlers and the rest are read when used, so a new closure does not drop the connection.
		const stream = untrack(() =>
			createEventStream({
				...options(),
				url: target,
				cursor: from,
				credentials: send,
				onEvent: (message) => {
					options().onEvent?.(message);
					options().events?.[message.event]?.(message.data, message);
				},
				onState: (next) => {
					state = next;
					options().onState?.(next);
				},
			})
		);
		state = stream.state;
		return () => {
			stream.close();
		};
	});

	return {
		get state() {
			return state;
		},
		get connected() {
			return state === "live";
		},
	};
}
