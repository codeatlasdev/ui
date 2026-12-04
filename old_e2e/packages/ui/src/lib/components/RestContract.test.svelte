<script lang="ts">
	// #1066: renders one component with the attributes every component must forward.
	import type { Component } from "svelte";

	interface Props {
		// biome-ignore lint/suspicious/noExplicitAny: the component under test is any component of the package
		Comp: Component<any>;
		// biome-ignore lint/suspicious/noExplicitAny: the host that gives the component its context, when it needs one
		Host?: Component<any>;
		props?: Record<string, unknown>;
		hostProps?: Record<string, unknown>;
		/** Names of the snippet props that get a text snippet (`children` too, for the host). */
		snippets?: string[];
		attrs: Record<string, string>;
	}

	let { Comp, Host, props = {}, hostProps = {}, snippets = [], attrs }: Props = $props();
</script>

{#snippet text()}Content{/snippet}
{#snippet inner()}
	<Comp {...props} {...Object.fromEntries(snippets.map((n) => [n, text]))} {...attrs} />
{/snippet}

<p id="rc-desc">Described</p>
{#if Host}
	<Host {...hostProps} children={inner} />
{:else}
	{@render inner()}
{/if}
