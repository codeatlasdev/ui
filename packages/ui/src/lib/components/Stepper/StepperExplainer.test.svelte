<script lang="ts">
	import Stepper from "./Stepper.svelte";
</script>

<Stepper steps={[{ label: "Plan" }, { label: "Discount" }, { label: "Review" }]} current={null} readonly />
