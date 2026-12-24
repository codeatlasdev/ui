<script lang="ts">
	import Collapsible from "../Collapsible/Collapsible.svelte";
	import Accordion from "./Accordion.svelte";
	import AccordionItem from "./AccordionItem.svelte";
</script>

<Accordion value="brand">
	<AccordionItem value="brand" title="Brand">Colors</AccordionItem>
	<AccordionItem value="shape" title="Shape">Radius</AccordionItem>
</Accordion>
<Collapsible title="Filters" open>Fields</Collapsible>
