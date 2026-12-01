<script lang="ts">
	import Avatar from "../Avatar/Avatar.svelte";
	import { toast } from "../../stores/toast.svelte.js";
	import Toaster from "./Toaster.svelte";
	import type { ToastPosition } from "../../stores/toast.svelte.js";

	let { position, max }: { position?: ToastPosition; max?: number } = $props();
	let opened = $state(0);
	let replied = $state(0);

	$effect(() => {
		(globalThis as { __rich?: unknown }).__rich = {
			dm: () =>
				toast.show("Ana: lunch?", {
					avatar,
					duration: 0,
					onclick: () => (opened += 1),
					actions: [
						{ label: "Reply", onClick: () => (replied += 1) },
						{ label: "Mute", onClick: () => {} },
					],
				}),
		};
	});
</script>

{#snippet avatar()}<Avatar alt="Ana Souza" size="sm" />{/snippet}

<Toaster {position} {max} />
<span data-testid="opened">{opened}</span>
<span data-testid="replied">{replied}</span>
