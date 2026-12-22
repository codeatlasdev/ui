import { getContext, setContext } from "svelte";

const KEY = Symbol("ca-feed-option");

/** `FeedList` tells its rows whether each one is an `option` of a listbox: a row is then no control of its own (#2222). */
export const provideFeedOption = (selectable: () => boolean) => setContext(KEY, selectable);

/** Whether the component sits in an `option` of a `FeedList selectable`. Call it at init. */
export const useFeedOption = () => getContext<(() => boolean) | undefined>(KEY) ?? (() => false);
