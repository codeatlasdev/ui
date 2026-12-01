<script lang="ts">
	import AppList from "./AppList.svelte";

	interface User {
		id: number;
		name: string;
		role: string;
		code?: number;
		active?: boolean;
	}

	interface Props {
		perPage?: number;
		withEmpty?: boolean;
		/** Omit `searchKeys`, so the list searches its default fields. */
		allFields?: boolean;
		data?: User[];
		search?: "field" | "expand";
		properties?: Record<string, boolean>;
		showRole?: boolean;
	}

	let {
		perPage = 3,
		withEmpty = false,
		allFields = false,
		search,
		properties = undefined,
		showRole = false,
		data = [
			{ id: 1, name: "Ana", role: "Admin" },
			{ id: 2, name: "Bruno", role: "User" },
			{ id: 3, name: "Carla", role: "User" },
			{ id: 4, name: "Diego", role: "Admin" },
			{ id: 5, name: "Elisa", role: "User" },
		],
	}: Props = $props();
</script>

<main>
	<AppList
		title="Users"
		{data}
		{perPage}
		searchKeys={allFields ? undefined : ["name"]}
		searchPlaceholder="Search…"
		{search}
		{properties}
	>
		{#snippet actions()}
			<button type="button">New</button>
		{/snippet}
		{#snippet filters(list)}
			<button type="button" onclick={() => list.setFilter("role", "Admin")}>Admins only</button>
		{/snippet}
		{#snippet empty()}
			{#if withEmpty}<p>Nothing here</p>{/if}
		{/snippet}
		{#snippet children(list, visible)}
			<ul aria-label="Results">
				{#each list.rows as u (u.id)}
					<li>{u.name}{#if showRole && visible('role')} <span data-prop="role">{u.role}</span>{/if}</li>
				{/each}
			</ul>
		{/snippet}
	</AppList>
</main>
