<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Card, Flex, Stack, Stepper, TextField } from '@codeatlasdev/ui';

  const uid = $props.id();
  const steps = [
    { label: 'Account', description: 'Who you are' },
    { label: 'Workspace', description: 'Name and address' },
    { label: 'Review', description: 'Check and send' },
  ];

  let step = $state(0);
  let name = $state('');
  let email = $state('');
  let workspace = $state('');
  let address = $state('');
  let status = $state('');

  const last = $derived(step === steps.length - 1);
  const stepEls: HTMLElement[] = [];
  const titleEls: HTMLElement[] = [];

  // Next and Stepper bubbles both land here: going forward is only allowed over steps whose fields
  // are valid, and the first invalid step is shown with the browser's own message.
  const invalid = (i: number) => stepEls[i]?.querySelector<HTMLInputElement>(':invalid');
  function go(to: number) {
    status = '';
    const blocked = steps.findIndex((_, i) => i >= step && i < to && invalid(i));
    step = blocked === -1 ? to : blocked;
    if (blocked !== -1) tick().then(() => invalid(blocked)?.reportValidity());
  }

  // Focus follows the step: the title of the step that just appeared, whichever control moved it.
  let focused = 0;
  $effect(() => {
    if (step === focused) return;
    focused = step;
    titleEls[step]?.focus();
  });

  // A real app posts to its server and drops this handler: the form works as plain HTML without it.
  function submit(e: SubmitEvent) {
    e.preventDefault();
    status = `Thanks, ${name}.`;
  }
</script>

<Card p="6" full>
  <form method="post" onsubmit={submit}>
    <Stack gap="6">
      <div class="js-only">
        <Stepper {steps} bind:current={() => step, go} />
      </div>

      <div class="steps">
        {#each steps as s, i}
          <section
            bind:this={stepEls[i]}
            class="step"
            data-active={i === step}
            aria-labelledby="{uid}-title-{i}"
          >
            <h2 id="{uid}-title-{i}" class="title" tabindex="-1" bind:this={titleEls[i]}>{s.label}</h2>
            <div class="fields">
              {#if i === 0}
                <TextField label="Full name" name="name" required autocomplete="name" bind:value={name} />
                <TextField label="Email" name="email" type="email" required autocomplete="email" bind:value={email} />
              {:else if i === 1}
                <TextField label="Workspace name" name="workspace" required bind:value={workspace} />
                <TextField label="Address" name="address" prefix="app.example.com/" required bind:value={address} />
                <p class="hint">Lowercase letters, numbers and dashes. You can change it later.</p>
              {:else}
                <dl class="summary">
                  <dt>Name</dt><dd>{name || 'Not filled'}</dd>
                  <dt>Email</dt><dd>{email || 'Not filled'}</dd>
                  <dt>Workspace</dt><dd>{workspace || 'Not filled'}</dd>
                  <dt>Address</dt><dd>app.example.com/{address}</dd>
                </dl>
              {/if}
            </div>
          </section>
        {/each}
      </div>

      <Flex gap="2" justify="end" align="center">
        <p class="status" role="status">{status}</p>
        <div class="js-only">
          <Button variant="ghost" disabled={step === 0} onclick={() => go(step - 1)}>Back</Button>
        </div>
        <div class={['js-only', { off: last }]}>
          <Button variant="filled" onclick={() => go(step + 1)}>Next</Button>
        </div>
        <div class={['submit', { off: !last }]}>
          <Button variant="filled" type="submit">Finish</Button>
        </div>
      </Flex>
    </Stack>
  </form>
</Card>

<style>
  /* One grid cell: every step sits in it, the tallest sets the height, so the card never changes
     size between steps. The hidden steps stay laid out (visibility, not display) and leave the tab
     order and the accessibility tree. */
  .steps {
    display: grid;
  }
  .step {
    grid-area: 1 / 1;
    visibility: hidden;
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-4);
    min-width: 0;
  }
  .step[data-active='true'] {
    visibility: visible;
  }
  .title {
    margin: 0;
    font-family: var(--ca-font-display);
    font-size: var(--ca-font-size-h6);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-text-primary);
    outline-offset: var(--ca-space-1);
  }
  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-3);
  }
  .hint {
    margin: 0;
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }
  .summary {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--ca-space-2) var(--ca-space-4);
    margin: 0;
    color: var(--ca-text-secondary);
  }
  .summary dt {
    color: var(--ca-text-primary);
  }
  .summary dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .status {
    margin: 0;
    margin-inline-end: auto;
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }
  .off {
    display: none;
  }

  /* No JavaScript: nothing can change the step, so show them all, each under its section title,
     in the page flow, with the real submit button and without the controls that need a script.
     A media query: the noscript element with a style inside also applies on client navigation. */
  @media (scripting: none) {
    .steps {
      gap: var(--ca-space-6);
    }
    .step {
      grid-area: auto;
      visibility: visible;
    }
    .js-only {
      display: none;
    }
    .submit.off {
      display: block;
    }
  }
</style>
