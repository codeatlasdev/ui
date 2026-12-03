<script lang="ts">
  import { MotionStage, announce } from '@codeatlasdev/ui';

  const CODE = 'npm i @codeatlasdev/ui';
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function copy(real: boolean) {
    if (real) navigator.clipboard?.writeText(CODE).catch(() => {});
    copied = true;
    announce('Copied to clipboard');
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1600);
  }

  // Autoplay "clicks" copy without touching the real clipboard.
  const autoplay = (node: HTMLElement) => {
    copied = false;
    const t = setTimeout(() => copy(false), 500);
    return () => {
      clearTimeout(t);
      clearTimeout(timer);
      copied = false;
    };
  };
</script>

<MotionStage label="Copy to check: the copy icon morphs into a check mark" loop={2800}>
  {#snippet children(m)}
    {#key m.cycle}
      <div class="cc" {@attach (node) => (m.playing && !m.reduced ? autoplay(node) : undefined)}>
        <code class="cc__code">{CODE}</code>
        <button
          type="button"
          class="cc__btn"
          class:cc__btn--done={copied}
          class:cc__btn--still={m.reduced}
          onclick={() => copy(true)}
        >
          <svg viewBox="0 0 24 24" class="cc__icon" aria-hidden="true">
            <!-- Copy: two sheets. Check: one stroke that draws itself. They cross-fade and the sheets slide into the tick. -->
            <g class="cc__sheets">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15V6a2 2 0 0 1 2-2h9" />
            </g>
            <path class="cc__tick" d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
          </svg>
          <span class="ca-sr-only">{copied ? 'Copied' : 'Copy command'}</span>
        </button>
      </div>
    {/key}
  {/snippet}
</MotionStage>

<style>
  .cc {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    padding: var(--ca-space-2) var(--ca-space-2) var(--ca-space-2) var(--ca-space-4);
    border: var(--ca-border-width-thin) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-surface-raised);
    max-inline-size: 100%;
  }
  .cc__code {
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    overflow-wrap: anywhere;
  }
  .cc__btn {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: var(--ca-touch-target);
    block-size: var(--ca-touch-target);
    padding: 0;
    border: none;
    border-radius: var(--ca-radius-md);
    background: none;
    color: var(--ca-text-secondary);
    cursor: pointer;
    transition: color 200ms var(--ca-ease-emphasized);
  }
  .cc__btn--done {
    color: var(--ca-semantic-success);
  }
  .cc__btn:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
  .cc__icon {
    --cc-icon-inline-size: 20px;
    --cc-icon-block-size: 20px;
    inline-size: var(--cc-icon-inline-size);
    block-size: var(--cc-icon-block-size);
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .cc__sheets {
    transform-origin: var(--ca-space-3) var(--ca-space-3);
    transition:
      transform 280ms var(--ca-ease-emphasized),
      opacity 200ms var(--ca-ease-emphasized);
  }
  .cc__tick {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    transition: stroke-dashoffset var(--ca-duration-slow) var(--ca-ease-emphasized) 120ms;
  }
  .cc__btn--done .cc__sheets {
    transform: scale(0.6);
    opacity: 0;
  }
  .cc__btn--done .cc__tick {
    stroke-dashoffset: 0;
  }
  .cc__btn--still .cc__sheets,
  .cc__btn--still .cc__tick {
    transition: none;
  }
</style>
