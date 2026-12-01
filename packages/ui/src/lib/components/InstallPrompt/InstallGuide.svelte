<script lang="ts">
  /**
   * InstallGuide: the steps that install the app in the browser and system this page runs in, one slide
   * each with a drawing of that browser's own screen (Safari's toolbar on an iPhone, Chrome's address bar
   * on Windows) and the name of the browser and the system above it. A browser that cannot install a web
   * app shows nothing. Pure `installGuide(env)` from `@codeatlasdev/ui/pwa` picks the steps.
   *
   *   <InstallGuide />                         the page's own browser and system
   *   <InstallGuide env={{ platform: "android", browser: "samsung" }} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { Share, SquarePlus } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { installPrompt } from '../../i18n/groups/installPrompt.js';
  import { type Env, detectEnv } from '../../pwa/detect.js';
  import { installGuide } from '../../pwa/install-steps.js';
  import Carousel from '../Carousel/Carousel.svelte';
  import CarouselItem from '../Carousel/CarouselItem.svelte';
  import InstallMock from './InstallMock.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    /** The browser and system to show the steps of. Default: this page's, from `detectEnv()`. */
    env?: Pick<Env, 'platform' | 'browser'>;
    class?: string;
  }

  let { env, class: className = '', ...rest }: Props = $props();

  const t = useMessages(installPrompt);
  const here = $derived(env ?? detectEnv());
  const guide = $derived(installGuide(here));
  const where = $derived.by(() => {
    const m = t().installPrompt;
    return m.where(m.browsers[here.browser], m.systems[here.platform]);
  });
  const text = (id: string): string => {
    const m = t().installPrompt;
    if (id === 'share') return m.iosShare;
    if (id === 'add-home') return m.iosAdd;
    return m.steps[id as keyof typeof m.steps];
  };
</script>

{#if guide}
  <div {...rest} class="ca-install-guide ca-install__steps {className}" data-device={guide.device} data-browser={here.browser} data-system={here.platform}>
    <Carousel label={t().installPrompt.guide} dots={guide.steps.length > 1} arrows={guide.steps.length > 1}>
      {#each guide.steps as id (id)}
        <CarouselItem>
          <div class="ca-install-guide__step" data-step={id}>
            <p class="ca-install-guide__where">{where}</p>
            <InstallMock {id} device={guide.device} />
            <p class="ca-install-guide__text">
              {text(id)}
              {#if id === 'share' || id === 'browser-share' || id === 'mac-share'}
                <span class="ca-install__glyph" aria-hidden="true"><Share size={14} stroke-width={2} /></span>
              {:else if id === 'add-home'}
                <span class="ca-install__glyph" aria-hidden="true"><SquarePlus size={14} stroke-width={2} /></span>
              {/if}
            </p>
          </div>
        </CarouselItem>
      {/each}
    </Carousel>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-install-guide { min-width: 0; margin-top: var(--ca-space-2); }
    .ca-install__steps { padding: 0; }
    .ca-install__glyph {
      display: inline-flex;
      vertical-align: middle;
      color: var(--ca-brand-main);
    }
    .ca-install-guide__step {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      padding-inline: var(--ca-space-1);
    }
    .ca-install-guide__where {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-secondary);
    }
    .ca-install-guide__text {
      margin: 0;
      font-size: var(--ca-font-size-body2);
      line-height: var(--ca-line-height-relaxed);
      color: var(--ca-text-primary);
    }
}
</style>
