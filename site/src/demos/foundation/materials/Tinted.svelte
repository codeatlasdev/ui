<script lang="ts">
	import { Surface } from "@codeatlasdev/ui";
</script>

<div class="backdrop">
	<Surface material="glass" tone="brand" class="chip">
		<p>Tinted</p>
	</Surface>
	<Surface material="glass" glow class="chip">
		<p>Glowing</p>
	</Surface>
	<Surface material="glass" tone="brand" glow class="chip">
		<p>Tinted + glowing</p>
	</Surface>
</div>

<style>
	.backdrop {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-3);
		width: 100%;
		padding: var(--ca-space-6);
		border-radius: var(--ca-radius-lg);
		background: linear-gradient(135deg, var(--ca-brand-main) 0%, var(--ca-semantic-info) 50%, var(--ca-semantic-success) 100%);
	}
	.backdrop :global(.chip) {
		flex: 1;
		min-width: 8.5rem;
		padding: var(--ca-space-5) var(--ca-space-6);
		border-radius: var(--ca-radius-md);
	}
	p {
		margin: 0;
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
</style>
