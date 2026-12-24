import { getContext, setContext } from "svelte";
import { createIds, type Ids } from "../../primitives/index.js";

export { createIds };

/** Shared between Tabs, TabsList, TabsTrigger and TabsContent. */
export interface TabsContext {
	readonly ids: Ids;
	/** Currently selected tab value. */
	readonly value: string | undefined;
	readonly variant: TabsVariant;
	/** The list stretches across its container. */
	readonly fill: boolean;
	readonly orientation: "horizontal" | "vertical";
	readonly sizing: "content" | "equal";
	/** `automatic`: focusing a tab selects it. `manual`: focus only moves; Enter, Space or a click selects (#1075). */
	readonly activation: "automatic" | "manual";
	select(value: string): void;
	/** A `TabsContent` for `value` is mounted: its trigger may point `aria-controls` at it. */
	hasPanel(value: string): boolean;
	/** Called by `TabsContent`; returns the cleanup. */
	registerPanel(value: string): () => void;
}

export type TabsVariant = "pill" | "line";
export type TabsOrientation = "horizontal" | "vertical";

const KEY = Symbol("ca-tabs");

export function setTabsContext(ctx: TabsContext) {
	setContext(KEY, ctx);
}

/** Tab values are free-form; ids must not contain whitespace. */
export const idKey = (value: string) => value.replace(/\s+/g, "-");

export function getTabsContext(): TabsContext {
	const ctx = getContext<TabsContext | undefined>(KEY);
	if (!ctx) throw new Error("[ca-ui] TabsList/TabsTrigger/TabsContent must be used inside <Tabs>");
	return ctx;
}
