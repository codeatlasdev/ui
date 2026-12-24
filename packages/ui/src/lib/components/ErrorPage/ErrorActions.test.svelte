<script lang="ts">
	import ErrorActions from "./ErrorActions.svelte";
	import QueryError from "./QueryError.svelte";
	import RouteError from "./RouteError.svelte";
</script>

<ErrorActions>
	{#snippet actions({ message })}<button>Report {message}</button>{/snippet}
	<QueryError error={{ status: 404 }} onretry={() => {}} />
	<RouteError error={{ status: 403 }} />
	<QueryError>
		{#snippet actions()}<button>Own</button>{/snippet}
	</QueryError>
</ErrorActions>
