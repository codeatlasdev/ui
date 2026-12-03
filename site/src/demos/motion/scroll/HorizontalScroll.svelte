<script lang="ts">
  import { MotionStage, type MotionCtx } from '@codeatlasdev/ui';
  import type { Attachment } from 'svelte/attachments';

  const native = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()');

  const slides = [
    { n: '01', title: 'Capture', body: 'Scan a receipt, the amount and merchant fill in.' },
    { n: '02', title: 'Categorize', body: 'Rules sort it into Travel, Meals or Software.' },
    { n: '03', title: 'Approve', body: 'Managers approve from the lock screen.' },
    { n: '04', title: 'Reimburse', body: 'Paid out on the next Friday run.' }
  ];

  // Fallback: write vertical progress (0..1) to --p; the track translates by -p * (slides - 1) * 100% of a slide.
  const track = (m: MotionCtx): Attachment<HTMLElement> => (el) => {
    if (native) return;
    const write = () => {
      const max = el.scrollHeight - el.clientHeight;
      if (!m.reduced) el.style.setProperty('--p', String(max > 0 ? el.scrollTop / max : 0));
    };
    write();
    el.addEventListener('scroll', write, { passive: true });
    return () => el.removeEventListener('scroll', write);
  };

  // Autoplay = scroll down in 3200ms (ease-in-out), which slides the track sideways; wheel or touch = takeover.
  const drive = (m: MotionCtx): Attachment<HTMLElement> => (el) => {
    const stop = () => m.takeover();
    el.addEventListener('wheel', stop, { passive: true });
    el.addEventListener('touchmove', stop, { passive: true });
    let raf = 0;
    if (m.playing) {
      void m.cycle;
      el.scrollTop = 0;
      const to = el.scrollHeight - el.clientHeight;
      const t0 = performance.now();
      const step = (now: number) => {
        if (!m.playing) return; // taken over or paused: never write a frame after the user starts scrolling
        const t = Math.min(1, (now - t0) / 3200);
        el.scrollTop = to * (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('wheel', stop);
      el.removeEventListener('touchmove', stop);
    };
  };
</script>

<MotionStage label="Horizontal scroll section: scrolling down slides four cards sideways" loop={5600}>
  {#snippet children(m)}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="hs"
      class:hs--native={native}
      class:hs--final={m.reduced}
      role="region"
      aria-label="Expense flow, four steps"
      tabindex="0"
      {@attach track(m)}
      {@attach drive(m)}
    >
      <div class="hs__pin">
        <ol class="hs__rail">
          {#each slides as s (s.n)}
            <li class="hs__slide">
              <span class="hs__n">{s.n}</span>
              <p class="hs__title">{s.title}</p>
              <p class="hs__body">{s.body}</p>
            </li>
          {/each}
        </ol>
        <div class="hs__bar" aria-hidden="true"><span class="hs__fill"></span></div>
      </div>
      <div class="hs__track" aria-hidden="true"></div>
    </div>
  {/snippet}
</MotionStage>

<style>
  .hs {
    --hs-max-inline-size: 360px;
    --p: 0;
    inline-size: 100%;
    max-inline-size: var(--hs-max-inline-size);
    block-size: 13rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    border-radius: var(--ca-radius-lg);
    box-shadow: inset 0 0 0 1px var(--ca-outline-subtle);
    scroll-timeline: --hs block;
  }
  .hs--final { --p: 1; }
  .hs__pin {
    position: sticky;
    inset-block-start: 0;
    /* sticky already establishes the containing block for the absolute progress bar */
    block-size: 13rem;
    overflow: hidden;
    contain: paint;
  }
  .hs__track { block-size: 30rem; }
  .hs__rail {
    display: flex;
    margin: 0;
    padding: 0;
    list-style: none;
    inline-size: 400%;
    block-size: calc(100% - var(--ca-space-1));
    transform: translateX(calc(var(--p) * -75%));
  }
  .hs__slide {
    flex: 0 0 25%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--ca-space-1);
    padding: var(--ca-space-4) var(--ca-space-5);
    box-sizing: border-box;
  }
  .hs__n { font-family: var(--ca-font-mono); font-size: var(--ca-font-size-caption); color: var(--ca-brand-text); letter-spacing: 0.08em; }
  .hs__title { margin: 0; font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .hs__body { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .hs__bar { --hs-bar-block-size: 4px; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: var(--hs-bar-block-size); background: var(--ca-outline-subtle); }
  .hs__fill { display: block; block-size: 100%; background: var(--ca-brand-main); transform-origin: left center; transform: scaleX(var(--p)); }

  @supports (animation-timeline: scroll()) {
    .hs--native:not(.hs--final) .hs__rail {
      animation-name: slide;
      animation-timing-function: linear;
      animation-fill-mode: both;
      animation-duration: 1ms;
      animation-timeline: --hs;
    }
    .hs--native:not(.hs--final) .hs__fill {
      animation-name: fill;
      animation-timing-function: linear;
      animation-fill-mode: both;
      animation-duration: 1ms;
      animation-timeline: --hs;
    }
    @keyframes slide {
      from { transform: translateX(0); }
      to { transform: translateX(-75%); }
    }
    @keyframes fill {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
  }
</style>
