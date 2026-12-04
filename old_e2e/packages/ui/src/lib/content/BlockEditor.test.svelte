<script lang="ts">
	import BlockEditor from "./BlockEditor.svelte";
	import type { Block } from "./blocks.js";
	import type { BlockDraft } from "./draft.js";

	let {
		initial = [],
		changes = [],
		draft,
		version,
		onpublish,
		preview = false,
	}: {
		initial?: Block[];
		changes?: Block[][];
		draft?: BlockDraft;
		version?: number;
		onpublish?: (blocks: Block[]) => void | Promise<void>;
		preview?: boolean;
	} = $props();
	// svelte-ignore state_referenced_locally
	let blocks = $state<Block[]>(initial);
</script>

<BlockEditor bind:blocks label="Post" {draft} {version} {onpublish} {preview} onchange={(b) => changes.push(b)} />
<output data-testid="json">{JSON.stringify(blocks.map((b) => b.id))}</output>
