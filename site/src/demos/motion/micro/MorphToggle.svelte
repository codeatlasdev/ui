<script lang="ts">
  import { MotionStage } from '@codeatlasdev/ui';

  const uid = $props.id();
  let dark = $state(false);

  // Autoplay flips the switch once per cycle.
  const flip = (node: HTMLElement) => {
    const t = setTimeout(() => (dark = !dark), 700);
    return () => clearTimeout(t);
  };
</script>

<MotionStage label="Morphing toggle: a sun morphs into a moon" loop={2400}>
  {#snippet children(m)}
    {#key m.cycle}
      <div class="tg" {@attach (node) => (m.playing && !m.reduced ? flip(node) : undefined)}>
        <button
          type="button"
          role="switch"
          aria-checked={dark}
          aria-label="Dark mode"
          class="tg__btn"
          class:tg__btn--dark={dark}
          class:tg__btn--still={m.reduced}
          onclick={() => (dark = !dark)}
        >
          <svg viewBox="0 0 24 24" class="tg__icon" aria-hidden="true">
            <!-- The sun's disc: a mask circle slides in and bites it into a crescent. -->
            <mask id="{uid}-bite">
              <rect width="24" height="24" fill="white" />
              <circle class="tg__bite" cx="17" cy="7" r="7" fill="black" />
            </mask>
            <circle class="tg__disc" cx="12" cy="12" r="6" mask={`url(#${uid}-bite)`} />
            <g class="tg__rays">
              {#each [0, 45, 90, 135, 180, 225, 270, 315] as a}
                <line x1="12" y1="2" x2="12" y2="4.5" transform="rotate({a} 12 12)" />
              {/each}
            </g>
          </svg>
        </button>
        <p class="tg__label">{dark ? 'Dark' : 'Light'} appearance</p>
      </div>
    {/key}
  {/snippet}
</MotionStage>

<style>
  .tg {
    display: grid;
    justify-items: center;
    gap: var(--ca-space-3);
  }
  .tg__btn {
    display: grid;
    place-items: center;
    inline-size: var(--ca-touch-target);
    block-size: var(--ca-touch-target);
    padding: 0;
    border: var(--ca-border-width-thin) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-raised);
    color: var(--ca-text-primary);
    cursor: pointer;
    transition: background 280ms var(--ca-ease-emphasized);
  }
  .tg__btn--dark {
    background: var(--ca-brand-fill);
    color: var(--ca-brand-contrast);
  }
  .tg__btn:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
  .tg__icon {
    --tg-icon-inline-size: 26px;
    --tg-icon-block-size: 26px;
    inline-size: var(--tg-icon-inline-size);
    block-size: var(--tg-icon-block-size);
    fill: currentColor;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    transition: transform 420ms var(--ca-ease-emphasized);
  }
  .tg__disc {
    stroke: none;
  }
  .tg__rays {
    transform-origin: var(--ca-space-3) var(--ca-space-3);
    transition:
      transform 420ms var(--ca-ease-emphasized),
      opacity 280ms var(--ca-ease-emphasized);
  }
  .tg__bite {
    transform: translate(var(--ca-space-2-5), calc(var(--ca-space-2-5) * -1));
    transition: transform 420ms var(--ca-ease-emphasized);
  }
  .tg__btn--dark .tg__icon {
    transform: rotate(-35deg);
  }
  .tg__btn--dark .tg__bite {
    transform: translate(0, 0);
  }
  .tg__btn--dark .tg__rays {
    transform: rotate(45deg) scale(0.4);
    opacity: 0;
  }
  .tg__btn--still,
  .tg__btn--still .tg__icon,
  .tg__btn--still .tg__bite,
  .tg__btn--still .tg__rays {
    transition: none;
  }
  .tg__label {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
</style>
