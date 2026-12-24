<script lang="ts">
	import { page } from "$app/state";
	import { RouteError } from "@codeatlasdev/ui";
</script>

<RouteError status={page.status} error={page.error} />
