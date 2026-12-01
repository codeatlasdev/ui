<script lang="ts">
	import ComposerAttachment from "./ComposerAttachment.svelte";
	import ComposerReply from "./ComposerReply.svelte";

	interface Props {
		onclose?: () => void;
		onremove?: () => void;
		progress?: number;
		error?: string;
	}
	let { onclose, onremove, progress, error }: Props = $props();
</script>

<ComposerReply author="Ana" {onclose}>See the logs</ComposerReply>
<ComposerAttachment name="plan.pdf" size={48213} {progress} {error} {onremove} />
