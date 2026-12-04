<script lang="ts">
	import AuthLayout from "./AuthLayout.svelte";
</script>

<AuthLayout logoMark="CA" logoName="CodeAtlas UI">
	{#snippet panel()}
		<h2 class="probe-panel">Join the waiting list</h2>
	{/snippet}
	<form class="probe-form">
		{#each { length: 4 } as _, i}
			<fieldset><legend>Step {i + 1}</legend><label>Field <input /></label></fieldset>
		{/each}
	</form>
</AuthLayout>

<style>
	/* A form two screens tall, as the waitlist was when every step showed. */
	.probe-form { display: grid; gap: 700px; }
</style>
