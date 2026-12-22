<script lang="ts">
	// The same `Boundary` four times, each held in one of its states, so all of them are in view at once.
	import { Badge, Boundary, Button, Card, EmptyState, UserCell } from "@codeatlasdev/ui";
	import { createResource } from "@codeatlasdev/ui/resource";

	const PEOPLE = [
		{ name: "Marta Lopes", note: "Riverside School", status: "Active" },
		{ name: "Jonas Weber", note: "Cedar Architects", status: "Invited" },
		{ name: "Priya Nair", note: "Atlas Couriers", status: "Active" },
	];
	const STATES = [
		{ title: "Ready", data: createResource(async () => PEOPLE) },
		{ title: "Loading", data: createResource<typeof PEOPLE>(() => new Promise(() => {})) },
		{ title: "Empty", data: createResource<typeof PEOPLE>(async () => []) },
		{ title: "Error", data: createResource<typeof PEOPLE>(() => Promise.reject(new Error("offline"))) },
	];
</script>

<div class="st" data-ca-audit-ignore="repeated-empty: the empty and error states are what this section shows">
	{#each STATES as s (s.title)}
		<Card title={s.title} headingLevel={3}>
			<Boundary resource={s.data} shape="list:3" delay={0} label={`Customers, ${s.title}`}>
				{#snippet empty()}
					<EmptyState scene="list" title="No customers yet" description="Invite the first one to get started.">
						{#snippet actions()}<Button size="sm" variant="outlined">Invite a customer</Button>{/snippet}
					</EmptyState>
				{/snippet}
				{#snippet children(rows)}
					<ul class="st__rows">
						{#each rows as r (r.name)}
							<li><UserCell size="md" name={r.name} note={r.note} /><Badge tone={r.status === "Active" ? "success" : "neutral"} subtle>{r.status}</Badge></li>
						{/each}
					</ul>
				{/snippet}
			</Boundary>
		</Card>
	{/each}
</div>

<style>
	.st {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		/* Every state has its final height before the page is live: nothing below moves. */
		--st-row: 21rem;
		grid-auto-rows: minmax(var(--st-row), auto);
		gap: var(--ca-space-5);
	}
	/* Stacked on a phone, a list needs less room than an empty or an error state. */
	@media (max-width: 599.98px) {
		.st { grid-auto-rows: auto; }
		.st > :global(*) { min-block-size: 15rem; }
		.st > :global(:nth-child(n + 3)) { min-block-size: var(--st-row); }
	}
	.st__rows {
		display: grid;
		gap: var(--ca-space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.st__rows li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-3);
	}
</style>
