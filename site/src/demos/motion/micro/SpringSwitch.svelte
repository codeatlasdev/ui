<script lang="ts">
  import { MotionStage } from '@codeatlasdev/ui';

  const uid = $props.id();
  let on = $state(false);
  let pressed = $state(false);

  const flip = (node: HTMLElement) => {
    on = false;
    const t0 = setTimeout(() => (pressed = true), 500);
    const t1 = setTimeout(() => {
      pressed = false;
      on = true;
    }, 640);
    const t2 = setTimeout(() => (on = false), 1700);
    return () => {
      [t0, t1, t2].forEach(clearTimeout);
      pressed = false;
    };
  };
</script>

<MotionStage label="Spring switch: the thumb stretches on press and overshoots into place" loop={2800}>
  {#snippet children(m)}
    {#key m.cycle}
      <div class="sw" {@attach (node) => (m.playing && !m.reduced ? flip(node) : undefined)}>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="{uid}-label"
          class="sw__track"
          class:sw__track--on={on}
          class:sw__track--press={pressed}
          class:sw__track--still={m.reduced}
          onclick={() => (on = !on)}
          onpointerdown={() => (pressed = true)}
          onpointerup={() => (pressed = false)}
          onpointerleave={() => (pressed = false)}
        >
          <span class="sw__thumb"></span>
        </button>
        <span class="sw__label" id="{uid}-label">Push notifications</span>
      </div>
    {/key}
  {/snippet}
</MotionStage>

<style>
  .sw {
    display: flex;
    align-items: center;
    gap: var(--ca-space-3);
  }
  /* The button is the 44px hit area; the visible 52x32 track is its ::before. */
  .sw__track {
    --sw-track-inline-size: 52px;
    position: relative;
    flex: none;
    inline-size: var(--sw-track-inline-size);
    block-size: var(--ca-touch-target);
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }
  .sw__track::before {
    content: '';
    position: absolute;
    inset-block: var(--ca-space-1-5);
    inset-inline: 0;
    border-radius: var(--ca-radius-pill);
    background: var(--ca-outline-default);
    transition: background var(--ca-duration-base) var(--ca-ease-emphasized);
  }
  .sw__track--on::before {
    background: var(--ca-brand-fill);
  }
  .sw__track:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
  .sw__thumb {
    --sw-thumb-inline-size: 24px;
    --sw-thumb-block-size: 24px;
    position: absolute;
    inset-block-start: var(--ca-space-2-5);
    inset-inline-start: var(--ca-space-1);
    inline-size: var(--sw-thumb-inline-size);
    block-size: var(--sw-thumb-block-size);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-raised);
    box-shadow: var(--ca-shadow-sm);
    transform-origin: left center;
    transition: transform 420ms var(--ca-ease-spring);
  }
  .sw__track--on .sw__thumb {
    transform: translateX(var(--ca-space-5));
  }
  .sw__track--press .sw__thumb {
    transform: scaleX(1.3);
  }
  .sw__track--on.sw__track--press .sw__thumb {
    transform: translateX(var(--ca-space-3-5)) scaleX(1.3);
  }
  .sw__track--still::before,
  .sw__track--still .sw__thumb {
    transition: none;
  }
  .sw__label {
    font-size: var(--ca-font-size-body2);
  }
</style>
