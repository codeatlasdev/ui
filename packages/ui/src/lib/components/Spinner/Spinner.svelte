<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { spinner } from '../../i18n/groups/spinner.js';
  import type { SVGAttributes } from 'svelte/elements';
  import type { GlyphSize } from '../../types.js';
  const t = useMessages(spinner);
  /** Other attributes go to the `<svg>`; a `role` or `aria-label` replaces the default `status` and localized name. */
  interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'class' | 'children' | 'viewBox' | 'fill' | 'xmlns'> {
    /** `sm` (16px), `md` (24px), `lg` (40px), a number of pixels or a length with its unit. @default "md" */
    size?: GlyphSize;
    class?: string;
    label?: string;
  }
  let { size = 'md', class: className = '', label, style, ...rest }: Props = $props();
  let px = $derived(+size ? `${size}px` : size);
</script>

<svg
  role="status"
  aria-label={label ?? t().spinner.label}
  {...rest}
  class="ca-spinner {className}"
  data-size={size}
  style="--spinner-size:{px};{style ?? ''}"
  viewBox="0 0 24 24"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
>
  <circle
    class="ca-spinner__track"
    cx="12" cy="12" r="10"
    stroke-width="2.5"
  />
  <path
    class="ca-spinner__arc"
    d="M12 2 a10 10 0 0 1 10 10"
    stroke-width="2.5"
    stroke-linecap="round"
  />
</svg>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* A word that is not a length falls back to 24px here, instead of filling the container (#2688). */
    @property --spinner-size {
      syntax: '<length>';
      inherits: false;
      initial-value: 24px;
    }
    .ca-spinner {
      display: inline-block;
      flex-shrink: 0;
      width: var(--spinner-size);
      height: var(--spinner-size);
      animation: ca-spin var(--ca-duration-spin) linear infinite;
    }
    .ca-spinner[data-size='sm'] { width: var(--ca-space-4); height: var(--ca-space-4); }
    .ca-spinner[data-size='lg'] { width: var(--ca-space-10); height: var(--ca-space-10); }
    .ca-spinner__track {
      stroke: var(--ca-outline-subtle);
    }
    .ca-spinner__arc {
      stroke: var(--ca-brand-main);
      fill: none;
    }
    @keyframes ca-spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-spinner {
        animation-duration: var(--ca-spinner-duration, 2s);
      }
    }
}
</style>
