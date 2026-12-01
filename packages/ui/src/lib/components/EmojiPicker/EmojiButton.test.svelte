<script lang="ts">
	import type { EmojiPick } from "../../emoji/types.js";
	import EmojiButton from "./EmojiButton.svelte";

	interface Props {
		onpick?: (pick: EmojiPick) => void;
		locale?: string;
		closeOnPick?: boolean;
	}
	let { onpick = () => {}, locale = "en", closeOnPick }: Props = $props();
</script>

<div style="padding: 120px 200px">
	<EmojiButton {onpick} {locale} {closeOnPick} />
</div>
