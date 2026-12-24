<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';

  /**
   * Other attributes go to the root: the bar itself, or the `.ca-skeleton-rows` wrapper when `rows > 1`
   * (`class` stays on every bar). `aria-hidden` stays owned: a skeleton is never read.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'aria-hidden'> {
    variant?: 'text' | 'circular' | 'rectangular' | 'rounded';
    width?: string | number;
    height?: string | number;
    rows?: number;
    class?: string;
  }
  let {
    variant = 'text',
    width,
    height,
    rows = 1,
    class: className = '',
    style: extra,
    ...rest
  }: Props = $props();

  function px(v: string | number | undefined) {
    if (v === undefined) return undefined;
    return typeof v === 'number' ? `${v}px` : v;
  }

  let style = $derived(
    [px(width) && `width:${px(width)}`, px(height) && `height:${px(height)}`]
      .filter(Boolean)
      .join(';')
  );
</script>

{#if rows > 1}
  <div {...rest} class="ca-skeleton-rows" style={extra}>
    {#each { length: rows } as _, i}
      <div
        class="ca-skeleton ca-skeleton--{variant} {className}"
        style={i === rows - 1 && variant === 'text' ? `${style};width:60%` : style}
        aria-hidden="true"
      ></div>
    {/each}
  </div>
{:else}
  <div
    {...rest}
    class="ca-skeleton ca-skeleton--{variant} {className}"
    style={extra ? `${style};${extra}` : style}
    aria-hidden="true"
  ></div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-skeleton {
      position: relative;
      overflow: hidden;
      background: var(--ca-action-hover);
    }
    .ca-skeleton::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, transparent, var(--ca-outline-subtle), transparent);
      transform: translateX(-100%);
      animation: ca-shimmer var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }
    .ca-skeleton--text {
      height: 1em;
      border-radius: var(--ca-radius-sm);
      width: 100%;
      --ca-skeleton-text-gap: 0.25em;
      margin-block: var(--ca-skeleton-text-gap);
    }
    .ca-skeleton--circular {
      border-radius: 50%;
      width: var(--ca-space-10);
      height: var(--ca-space-10);
    }
    .ca-skeleton--rectangular {
      border-radius: 0;
      width: 100%;
      height: calc(var(--ca-space-24) + var(--ca-space-6));
    }
    .ca-skeleton--rounded {
      border-radius: var(--ca-radius-md);
      width: 100%;
      height: calc(var(--ca-space-24) + var(--ca-space-6));
    }
    .ca-skeleton-rows {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
    }
    /* The sweep is a transform on a pseudo-element: it composites on the GPU, no repaint per frame.
       `ca-shimmer` (global keyframes) lives in utilities.css, shared with the `skeleton` prop. */
    /* Plain styles (flat, solid, outlined) draw no gradient: the block pulses its opacity instead.
       `ca-skeleton-pulse` (global keyframes) lives in utilities.css, shared with the `skeleton` prop. */
    :global(:is([data-style='flat'], [data-style='solid'], [data-style='outlined'], :root:not([data-style]))) .ca-skeleton {
      animation: ca-skeleton-pulse var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }
    :global(:is([data-style='flat'], [data-style='solid'], [data-style='outlined'], :root:not([data-style]))) .ca-skeleton::after {
      content: none;
      background: none;
      animation: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-skeleton { opacity: var(--ca-skeleton-opacity, 0.5); }
      .ca-skeleton::after { animation: none; }
      :global(:is([data-style='flat'], [data-style='solid'], [data-style='outlined'], :root:not([data-style]))) .ca-skeleton { animation: none; }
    }
}
</style>
