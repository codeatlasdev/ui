<script lang="ts">
	import TextField from "../components/TextField/TextField.svelte";
	import { urlParam } from "./url-state-codec.js";
	import { useUrlState } from "./url-state.svelte.js";

	const s = useUrlState({
		f: urlParam.choice("f", ["all", "mine", "unread"], "all"),
		q: urlParam.text("q"),
		p: urlParam.int("p", 1, { min: 1 }),
	});
	const q = s.field("q");
</script>

<output data-testid="state">{s.values.f}|{s.values.q}|{s.values.p}</output>
<button type="button" onclick={() => s.set({ f: "mine" })}>Mine</button>
<button type="button" onclick={() => s.set({ f: "unread", p: 2 })}>Unread page 2</button>
<button type="button" onclick={() => { s.set({ f: "mine" }); s.set({ p: 3 }); }}>Two writes</button>
<TextField label="Search" bind:value={q.value} />
