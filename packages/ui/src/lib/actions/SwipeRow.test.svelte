<script lang="ts">
	import { swipeAction } from "./swipe-action.js";
	import { undoable } from "./undoable.js";

	interface Props {
		onarchive?: (e: CustomEvent<{ source: string }>) => void;
		withUndo?: boolean;
	}
	let { onarchive, withUndo = false }: Props = $props();
	let archived = $state(false);

	function handle(e: CustomEvent<{ source: string }>) {
		onarchive?.(e);
		if (withUndo) {
			archived = true;
			undoable("Archived", () => (archived = false));
		}
	}
</script>

<ul class="rows">
	<li class="row" data-testid="row" hidden={archived} use:swipeAction onswipeaction={handle}>
		<span>Water outage tomorrow</span>
		<button type="button" data-ca-swipe-fallback>Archive</button>
	</li>
</ul>

<style>
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: flex;
		justify-content: space-between;
		padding: 16px;
	}
</style>
