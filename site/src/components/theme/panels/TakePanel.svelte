<script lang="ts">
  // Taking the theme home: the file, a prompt for an AI agent, a link, or this site. The code is one press away.
  import { Accordion, AccordionItem, Button, CodeTabs, CopyButton, Switch } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import type { SiteApply } from '../site-apply.svelte';
  import { agentPrompt, cssSource, shareURL, themeSource, wiringSource } from '../studio-output';
  import { encodeState, type StudioState } from '../studio-state';

  interface Props {
    theme: StudioState;
    /** "Apply to the whole site", owned by the studio so it runs with this panel closed (#1783). */
    site: SiteApply;
  }
  let { theme, site }: Props = $props();

  // `location` does not exist during SSR: render the code-only form until mounted.
  let base = $state<string | null>(null);
  onMount(() => {
    base = location.href;
  });
  const link = $derived(base === null ? `#t=${encodeState(theme)}` : shareURL(theme, base));
  const file = $derived(themeSource(theme));
  const codeTabs = $derived([
    { label: 'theme.ts', code: file },
    { label: 'CSS', code: cssSource(theme) },
    { label: 'SvelteKit', code: wiringSource('kit') },
    { label: 'Astro', code: wiringSource('astro') },
  ]);
</script>

<div class="ts-take">
  <CopyButton value={file} label="Copy theme.ts" variant="filled" size="lg" />
  <p class="ts-take__note">Goes in src/lib/theme.ts (SvelteKit) or src/theme.ts (Astro).</p>
  <CopyButton value={agentPrompt(theme)} label="Copy prompt for AI" variant="outlined" tone="neutral" size="lg" />
  <CopyButton value={link} label="Copy share link" variant="outlined" tone="neutral" size="lg" />

  <Switch checked={site.on} label="Try it on this site" onchange={(on) => site.toggle(on)} />
  <p class="ts-take__note">
    Only changes this browser: docs and gallery wear your theme.
    {#if site.differs}The site still wears another theme.{/if}
  </p>
  <Button variant="ghost" tone="neutral" onclick={() => site.toggle(false)}>Reset to the site's theme</Button>

  <Accordion type="single">
    <AccordionItem value="code" title="See the code">
      <CodeTabs tabs={codeTabs} sync="" />
    </AccordionItem>
  </Accordion>
</div>

<style>
  .ts-take {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--ca-space-3);
    min-width: 0;
  }
  .ts-take__note {
    margin: calc(var(--ca-space-2) * -1) 0 var(--ca-space-1);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
    text-align: center;
  }
</style>
