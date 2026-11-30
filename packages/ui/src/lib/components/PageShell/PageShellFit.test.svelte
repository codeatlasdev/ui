<script lang="ts">
	import PageShell from "./PageShell.svelte";

	let { fit, tall = false, flow = false }: { fit?: boolean; tall?: boolean; flow?: boolean } = $props();
</script>

<div class="fit-host" class:fit-host--flow={flow} style="--fit-tall:{tall ? '2000px' : '0px'}">
	<PageShell title="Home" description="Today." {fit} scroll={!flow}>
		<p>Session connected.</p>
		<div class="fit-region" data-testid="region">Queue</div>
	</PageShell>
</div>

<style>
	.fit-host { display: flex; flex-direction: column; width: 100vw; height: 100vh; overflow: hidden; }
	/* A shell with a 56px top bar and a 64px bottom bar, in window-scroll mode. */
	.fit-host--flow { display: block; height: auto; overflow: visible; --ca-shell-inset-top: 56px; --ca-shell-inset-bottom: 64px; }
	.fit-region { flex: 1; min-block-size: var(--fit-tall); }
</style>
