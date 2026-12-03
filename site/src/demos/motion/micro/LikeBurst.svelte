<script lang="ts">
  import { MotionStage } from '@codeatlasdev/ui';
  import { Heart } from '@lucide/svelte';

  const PARTICLES = 8;
  let liked = $state(false);
  let count = $state(128);
  // Bumped on every like so the particle ring remounts and plays again.
  let burst = $state(0);

  function toggle() {
    liked = !liked;
    count += liked ? 1 : -1;
    if (liked) burst += 1;
  }

  // Autoplay likes, then unlikes, once per cycle.
  const autoplay = (node: HTMLElement) => {
    liked = false;
    count = 128;
    const t1 = setTimeout(toggle, 600);
    const t2 = setTimeout(() => {
      if (liked) toggle();
    }, 1700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  };
</script>

<MotionStage label="Like burst: a heart pops and throws eight particles" loop={2600}>
  {#snippet children(m)}
    {#key m.cycle}
      <div class="like" {@attach (node) => (m.playing && !m.reduced ? autoplay(node) : undefined)}>
        <button
          type="button"
          class="like__btn"
          class:like__btn--on={liked}
          aria-pressed={liked}
          onclick={toggle}
        >
          <span class="like__heart" class:like__heart--pop={liked && !m.reduced}>
            <Heart size={22} aria-hidden="true" fill={liked ? 'currentColor' : 'none'} />
          </span>
          {#if liked && !m.reduced}
            {#key burst}
              <span class="like__ring" aria-hidden="true">
                {#each Array.from({ length: PARTICLES }, (_, i) => i) as i}
                  <i style="--a:{i * (360 / PARTICLES)}deg"></i>
                {/each}
              </span>
            {/key}
          {/if}
          <span class="like__label">Like</span>
          <span class="like__count">{count}</span>
        </button>
      </div>
    {/key}
  {/snippet}
</MotionStage>

<style>
  .like__btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    min-block-size: var(--ca-touch-target);
    padding-inline: var(--ca-space-5);
    border: var(--ca-border-width-thin) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-raised);
    color: var(--ca-text-primary);
    font: inherit;
    font-weight: var(--ca-font-weight-medium);
    cursor: pointer;
    transition: color 200ms var(--ca-ease-emphasized);
  }
  .like__btn--on {
    color: var(--ca-semantic-error);
  }
  .like__btn:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
  .like__heart {
    display: grid;
  }
  .like__heart--pop {
    animation: like-pop 460ms var(--ca-ease-spring);
  }
  .like__count {
    min-inline-size: 3ch;
    font-variant-numeric: tabular-nums;
  }
  .like__ring {
    position: absolute;
    inset-inline-start: calc(var(--ca-space-5) + var(--ca-space-3));
    inset-block-start: 50%;
    --like-ring-reach: 26px;
    pointer-events: none;
  }
  .like__ring i {
    --i-inline-size: 5px;
    --i-block-size: 5px;
    position: absolute;
    inline-size: var(--i-inline-size);
    block-size: var(--i-block-size);
    margin: calc(var(--i-inline-size) / -2);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-semantic-error);
    animation: like-particle 560ms var(--ca-ease-decelerate) both;
  }
  @keyframes like-pop {
    0% { transform: scale(1); }
    40% { transform: scale(1.45); }
    100% { transform: scale(1); }
  }
  @keyframes like-particle {
    from { opacity: 1; transform: rotate(var(--a)) translateY(0) scale(1); }
    to { opacity: 0; transform: rotate(var(--a)) translateY(calc(var(--like-ring-reach) * -1)) scale(0.3); }
  }
</style>
