<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';
  import { uid } from '../../utils/index.js';
  let glassId = $state(uid('lg'));

  /** Other attributes go to the root `<svg>`. */
  interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'style' | 'aria-hidden'> {
    optics: {
      frost: number;
      bend: number;
      depth: number;
      curvature: number;
      sheen: number;
      dispersion: number;
    };
    style?: string;
  }

  let { optics, style = '', class: className = '', ...rest }: Props = $props();
</script>

<svg {...rest}
  aria-hidden="true"
  class={['ca-x-liquid-glass', className]}
  {style}
>
  <defs>
    <filter id={glassId} x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="linearRGB">
      <feTurbulence
        type="fractalNoise"
        baseFrequency={optics.bend * 0.02}
        numOctaves={3}
        result="noise"
      />
      <feDisplacementMap
        in="SourceGraphic"
        in2="noise"
        scale={optics.frost}
        xChannelSelector="R"
        yChannelSelector="G"
        result="displaced"
      />
      <feComposite in="displaced" in2="SourceGraphic" operator="in" />
    </filter>
  </defs>
  <rect width="100%" height="100%" filter="url(#{glassId})" fill="none" />
</svg>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  /* The refraction layer covers its surface and never takes a pointer. */
  :global(.ca-x-liquid-glass) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    border-radius: inherit;
    overflow: hidden;
  }
}
</style>
