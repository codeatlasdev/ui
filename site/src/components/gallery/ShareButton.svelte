<script lang="ts">
	import { announce, IconButton, toast } from "@codeatlasdev/ui";
	import { Share2 } from "@lucide/svelte";

	let { title }: { title: string } = $props();

	/** The system's share sheet where there is one; elsewhere the address goes to the clipboard. */
	async function share() {
		const url = location.href;
		if (navigator.share) {
			// Closing the sheet rejects: that is the visitor's answer, not a failure.
			await navigator.share({ title, url }).catch(() => {});
			return;
		}
		try {
			await navigator.clipboard.writeText(url);
			toast.success("Link copied");
			announce("Link copied");
		} catch {
			toast.error("The link could not be copied. It is in the address bar.");
		}
	}
</script>

<IconButton variant="ghost" aria-label={`Share ${title}`} onclick={share}>
	<Share2 size={18} />
</IconButton>
