<script lang="ts">
	import RichTextEditor from "./RichTextEditor.svelte";
	import type { Variable } from "./rich.js";

	let {
		value = $bindable(""),
		changes = [],
		variables = [
			{ key: "first_name", label: "First name" },
			{ key: "order.total", label: "Order total" },
			{ key: "pickup_code", label: "Pickup code" },
		],
		engine = () => Promise.all([import("lexical"), import("@lexical/rich-text"), import("@lexical/history")]),
		disabled = false,
	}: {
		value?: string;
		changes?: string[];
		variables?: Variable[];
		engine?: () => Promise<readonly unknown[]>;
		disabled?: boolean;
	} = $props();
</script>

<RichTextEditor bind:value label="Message" {variables} {engine} {disabled} onchange={(v) => changes.push(v)} placeholder="Write the message" />
<output data-testid="value">{value}</output>
