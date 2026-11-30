<script lang="ts">
	import AccessDenied from "./AccessDenied.svelte";
	import QueryError from "./QueryError.svelte";
	import RequirePermission from "./RequirePermission.svelte";
	import RouteError from "./RouteError.svelte";

	interface Props {
		kind: "query" | "route" | "access" | "permission";
		onretry?: () => void;
		allowed?: boolean;
		alert?: boolean;
		minHeight?: string;
		error?: { status?: number; message?: string };
	}
	let { kind, onretry, allowed = false, alert, minHeight, error }: Props = $props();
</script>

{#if kind === "query"}
	<QueryError {onretry} {alert} {minHeight} message={error?.message} />
{:else if kind === "route"}
	<RouteError {error} {onretry} />
{:else if kind === "access"}
	<AccessDenied {minHeight} />
{:else}
	<RequirePermission {allowed} {minHeight}>
		<p data-testid="secret">Secret</p>
	</RequirePermission>
{/if}
