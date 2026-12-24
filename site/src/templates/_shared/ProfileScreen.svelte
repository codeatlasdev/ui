<script lang="ts">
  // The signed-in person: who they are here and when the roastery may interrupt them.
  import { AppForm, Avatar, Button, FormSection, PageShell, Switch, TextField, toast } from '@codeatlasdev/ui';
  import { untrack } from 'svelte';
  import { team } from '../torra/data/team';

  let { user }: { user: { name: string; email: string; role: string } } = $props();

  const job = $derived(team.find((p) => p.name === user.name)?.job ?? user.role);
  let name = $state(untrack(() => user.name));
  let email = $state(untrack(() => user.email));
  let batches = $state(true);
  let late = $state(true);
  let money = $state(false);

  // The admin only learns who is signed in after it mounts.
  $effect(() => {
    name = user.name;
    email = user.email;
  });

  const dirty = $derived(name !== user.name || email !== user.email || !batches || !late || money);
  function discard() {
    name = user.name;
    email = user.email;
    batches = late = true;
    money = false;
  }
</script>

<PageShell title="My profile" description="{job} at Torra, {user.role.toLowerCase()} access." width="reading">
<AppForm embedded>
  <FormSection title="You" layout="stack">
    <Avatar alt={name || '?'} size="lg" />
    <TextField label="Name" bind:value={name} autocomplete="name" description="Printed on the roast log and on reminders you send." />
    <TextField label="Email" type="email" bind:value={email} autocomplete="email" />
  </FormSection>

  <FormSection title="Tell me when" layout="stack">
    <Switch label="A coffee runs short" bind:checked={batches} />
    <p>{batches ? 'A message at 07:00 with what to roast.' : 'You find out on the Today page.'}</p>
    <Switch label="A cafe misses its usual order" bind:checked={late} />
    <p>{late ? 'One message, the third day after it was due.' : 'No message. The cafe list still marks it.'}</p>
    <Switch label="A cafe pays" bind:checked={money} />
    <p>{money ? 'Every payment, as it arrives.' : 'Payments only show under Money in.'}</p>
  </FormSection>

  {#snippet footer()}
    <Button variant="ghost" onclick={discard} disabled={!dirty}>Discard</Button>
    <Button variant="filled" onclick={() => toast.success('Profile saved')}>Save changes</Button>
  {/snippet}
</AppForm>
</PageShell>

<style>
  p { margin: 0 0 var(--ca-space-3); font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
