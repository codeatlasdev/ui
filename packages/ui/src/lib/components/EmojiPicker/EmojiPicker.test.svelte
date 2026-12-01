<script lang="ts">
	import type { CustomEmoji, EmojiPick, SkinTone } from "../../emoji/types.js";
	import EmojiPicker from "./EmojiPicker.svelte";

	interface Props {
		onpick?: (pick: EmojiPick) => void;
		locale?: string;
		recents?: number;
		skinTone?: SkinTone;
		customEmoji?: CustomEmoji[];
	}
	let { onpick = () => {}, locale = "en", recents, skinTone, customEmoji }: Props = $props();
</script>

<EmojiPicker {onpick} {locale} {recents} {skinTone} {customEmoji} />
