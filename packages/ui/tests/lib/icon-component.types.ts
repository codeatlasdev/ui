// Type test, checked by svelte-check (packages/ui tsconfig); no runtime part. #1807.
import { Send } from "@lucide/svelte";
import type { Component, Snippet } from "svelte";
import type { IconComponent, IconSource } from "../../src/lib/types.ts";

/** A `{#snippet}` declared in markup, as svelte-check types it. */
declare const markupSnippet: () => ReturnType<Snippet>;
declare const plain: Component<{ size?: number | string }>;

// A data field typed `IconComponent` (nav items, menu entries) renders it as a component: a snippet there
// would throw invalid_snippet_arguments, so it must not type-check.
// @ts-expect-error a snippet is not an icon component
export const snippetAsComponent: IconComponent = markupSnippet;
export const lucide: IconComponent = Send;
export const ownComponent: IconComponent = plain;
// A component's own `icon` prop takes either.
export const sources: IconSource[] = [Send, markupSnippet];
