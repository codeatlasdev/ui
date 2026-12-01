/**
 * Runs the handlers in order. A component that owns an event handler on its root composes the caller's
 * (`rest.onclick`) with its own: `onclick={chain(rest.onclick, toggle)}`, so a handler passed as an attribute is never
 * dropped (#1066).
 */
export const chain =
	<E>(...handlers: (((e: E) => unknown) | null | undefined)[]) =>
	(e: E): void => {
		for (const h of handlers) h?.(e);
	};
