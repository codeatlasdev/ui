<script lang="ts">
	import Button from "../components/Button/Button.svelte";
	import IconButton from "../components/Button/IconButton.svelte";
	import LinkCard from "../components/Docs/LinkCard.svelte";
</script>

<div class="frame">
	<Button id="filled" variant="filled">Save</Button>
	<Button id="outlined" variant="outlined">Export</Button>
	<IconButton id="icon-outlined" variant="outlined" aria-label="Add">+</IconButton>
	<LinkCard id="card" title="Guides" href="#guides" description="How-tos" />
	<a id="link" href="#x">Plain link</a>
	<!-- A scroll region is a Tab stop (axe scrollable-region-focusable): the element with no corners of its own. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div id="cell" role="region" aria-label="Cell" tabindex="0">Cell</div>
	<div id="panel" role="dialog" aria-label="Panel" tabindex="-1">Panel</div>
	<section id="region" tabindex="-1" aria-label="Region">Region</section>
	<h2 id="heading" tabindex="-1">Step 2</h2>
	<div id="surface" tabindex="-1">Work surface</div>
	<div role="application" aria-label="Board"><div id="node" role="group" aria-roledescription="node" aria-label="Alpha" tabindex="-1">Alpha</div></div>
	<div role="listbox" aria-label="Fruit"><div id="option" role="option" tabindex="-1" aria-selected="false">Apple</div></div>
	<div id="choices" role="listbox" aria-label="Plan" tabindex="0" aria-activedescendant="plan-a"><div id="plan-a" role="option" aria-selected="true">Basic</div></div>
</div>

<style>
	.frame { display: grid; gap: 16px; padding: 24px; }
</style>
