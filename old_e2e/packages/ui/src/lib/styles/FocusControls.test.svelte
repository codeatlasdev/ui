<script lang="ts">
	import { scrollFocusable } from "../actions/scroll-focusable.js";
	import Checkbox from "../components/Checkbox/Checkbox.svelte";
	import Chip from "../components/Chip/Chip.svelte";
	import ChipGroup from "../components/ChipGroup/ChipGroup.svelte";
	import RadioGroup from "../components/RadioGroup/RadioGroup.svelte";

	const items = [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
	];
</script>

<div class="frame">
	<Checkbox id="cb-off" label="Off" />
	<Checkbox id="cb-on" label="On" checked />
	<RadioGroup aria-label="Plan" {items} value="a" />
	<RadioGroup aria-label="Card plan" variant="cards" {items} value="a" />
	<ChipGroup label="Tags" {items} value="a" />
	<Chip id="chip" label="Filter" onclick={() => {}} />
	<div role="listbox" aria-label="Fruit" tabindex="0" aria-activedescendant="opt-hi">
		<div id="opt-hi" role="option" aria-selected="false" data-highlighted class="opt">Apple <span class="hint">red</span></div>
		<div id="opt-lo" role="option" aria-selected="true" class="opt">Pear</div>
	</div>
	<div role="menu" aria-label="Actions"><div id="item" role="menuitem" tabindex="-1">Rename</div></div>
	<div id="scroller" class="scroller" use:scrollFocusable><div class="tall">Long</div></div>
</div>

<style>
	.frame { display: grid; gap: 16px; padding: 24px; width: 360px; }
	.opt { padding: 8px; color: var(--ca-text-primary); background: var(--ca-action-hover); }
	.hint { color: var(--ca-text-hint); }
	.scroller { height: 80px; overflow: auto; }
	.tall { height: 400px; }
</style>
