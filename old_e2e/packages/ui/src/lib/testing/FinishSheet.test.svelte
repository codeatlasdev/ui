<script lang="ts">
  import { Button, Select, Sheet, TextField } from "../index.js";

  const count = 24;
  const onapply = (_f: { funnel: string; owner: string; month: string }) => {};

  let open = $state(true);
  let funnel = $state("");
  let owner = $state("");
  let month = $state("");

  const funnels = [
    { value: "us-visa", label: "US visa, renewal and consular interview" },
    { value: "eu-visa", label: "Schengen visa" },
  ];
  const owners = [
    { value: "ana", label: "Ana Souza" },
    { value: "bruno", label: "Bruno Lima" },
  ];

  function clear() {
    funnel = owner = month = "";
  }
  function apply() {
    onapply({ funnel, owner, month });
    open = false;
  }
</script>

<Button variant="outlined" onclick={() => (open = true)}>Filters</Button>

<Sheet bind:open title="Filters">
  <form id="filters" style="display: grid; gap: var(--ca-space-4)" onsubmit={(e) => { e.preventDefault(); apply(); }}>
    <Select label="Funnel" width="full" placeholder="All funnels" options={funnels} bind:value={funnel} />
    <Select label="Owner" width="full" placeholder="Anyone" options={owners} bind:value={owner} />
    <TextField label="Month" width="full" type="month" bind:value={month} />
  </form>
  {#snippet footer()}
    <div style="display: flex; gap: var(--ca-space-3)">
      <Button variant="outlined" onclick={clear}>Clear</Button>
      <Button onclick={apply}>Show {count} results</Button>
    </div>
  {/snippet}
</Sheet>
