<script lang="ts">
	// A picture of a design style made of real components, for the cards that link to its page. Rendered once at build
	// time: no island, nothing to tab through.
	import { Badge, Button, Card, KpiCard, TextField, TrendLine } from "@codeatlasdev/ui";

	interface Props {
		/** The class its recipe is scoped to (`lookCSS`). */
		scope: string;
		material: string;
		preset: string;
	}
	let { scope, material, preset }: Props = $props();
</script>

<div class="sample {scope}" data-ca-tokens data-style={material} data-preset={preset} inert aria-hidden="true" data-ca-audit-ignore="touching-blocks: a cropped picture of a style, not a form">
	<div class="sample__page">
		<div class="sample__head"><strong>Invoices</strong><Badge tone="success" subtle>12 paid</Badge></div>
		<KpiCard title="Received" value="$48,200" trend={12.4}>
			{#snippet chart()}<TrendLine data={[4, 6, 5, 8, 7, 9, 11]} color="var(--ca-brand-main)" label="Received, last 7 days" />{/snippet}
		</KpiCard>
		<Card>
			<TextField label="Client" value="Riverside School" />
			<div class="sample__row"><Button size="sm">Send</Button><Button size="sm" variant="outlined">Save draft</Button></div>
		</Card>
	</div>
</div>

<style>
	.sample {
		--sample-height: 21rem;
		block-size: var(--sample-height);
		overflow: hidden;
		background: var(--ca-page-mesh, none) var(--ca-surface-base);
		color: var(--ca-text-primary);
		font-family: var(--ca-font-sans);
		font-size: var(--ca-font-size-body2);
	}
	.sample__page {
		display: grid;
		gap: var(--ca-space-3);
		padding: var(--ca-space-5);
	}
	.sample__head,
	.sample__row {
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
	}
	.sample__head {
		justify-content: space-between;
	}
	.sample__head strong {
		font-family: var(--ca-font-display);
		font-size: var(--ca-font-size-h5);
		font-weight: var(--ca-font-weight-heading);
		letter-spacing: var(--ca-heading-tracking);
	}
	.sample__row {
		margin-block-start: var(--ca-space-3);
	}
</style>
