<script lang="ts">
  // The commonest shape of the bug: a row of cards that does not wrap, each with a fixed width. On a phone the row is
  // wider than the screen, so the whole page widens and the phone zooms it out. The detector runs in the 360 px frame
  // itself, the same `detect` an agent's `audit_screen` and the dev overlay run; the second choice adds the one line
  // the finding asks for.
  import { Button, SegmentedControl } from '@codeatlasdev/ui';
  import { explain } from '@codeatlasdev/ui/rules';
  import { detect } from '@codeatlasdev/ui/testing/detectors';

  const page = (fix: boolean) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
:root{--ca-sw-ink: oklch(0.22 0.005 85);--ca-sw-muted: oklch(0.45 0.01 85);--ca-sw-paper: oklch(0.965 0.006 90);--ca-sw-card: oklch(1 0 0);--ca-sw-edge: oklch(0.9 0.01 85);--ca-sw-text: 15px;--ca-sw-title: 40px;--ca-sw-s1: 8px;--ca-sw-s2: 12px;--ca-sw-s3: 16px;--ca-sw-s4: 20px;--ca-sw-r: 10px;--ca-sw-card-w: 9.5rem}
*{box-sizing:border-box}body{margin:0;font:var(--ca-sw-text)/1.45 system-ui,sans-serif;color:var(--ca-sw-ink);background:var(--ca-sw-paper)}
main{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--ca-sw-s3);padding:var(--ca-sw-s4)}
h1{margin:0;font-size:var(--ca-sw-title);line-height:1.15}.lead{margin:0;color:var(--ca-sw-muted)}
.steps{display:flex;gap:var(--ca-sw-s1)${fix ? ';flex-wrap:wrap' : ''}}
.steps div{flex:none;inline-size:var(--ca-sw-card-w);padding:var(--ca-sw-s2);border-radius:var(--ca-sw-r);background:var(--ca-sw-card);border:1px solid var(--ca-sw-edge)}
</style></head><body><main>
<h1>One theme, six languages</h1>
<p class="lead">Every page below is drawn in the style it describes.</p>
<div class="steps"><div>1. Decide the look</div><div>2. Start from a screen</div><div>3. Add parts</div></div>
</main></body></html>`;

  type Shown = ReturnType<typeof explain>;
  let version = $state<'before' | 'after'>('before');
  let frame = $state<HTMLIFrameElement>();
  let findings = $state<Shown[] | null>(null);
  let width = $state(0);
  let room = $state(360);
  const scale = $derived(Math.min(1, room / 360));
  const sideways = $derived(findings?.find((f) => f.rule === 'sideways-scroll'));
  const others = $derived(findings?.filter((f) => f.rule !== 'sideways-scroll').length ?? 0);

  // `detect` takes any page with `evaluate`: here it evaluates in the frame's own window.
  function inFrame(win: Window) {
    const fn = (win as unknown as { Function: FunctionConstructor }).Function;
    return { evaluate: (f: (a: never) => unknown, a?: unknown) => Promise.resolve(fn('a', `return (${f.toString()})(a)`)(a)) };
  }

  async function check() {
    const win = frame?.contentWindow;
    if (!win) return;
    width = win.document.documentElement.scrollWidth;
    findings = (await detect(inFrame(win), { only: ['sideways-scroll', 'gutter'] })).map(explain);
  }

  $effect(() => {
    if (frame) frame.srcdoc = page(version === 'after');
  });
</script>

<div class="sw">
  <SegmentedControl
    aria-label="Version"
    bind:value={version}
    items={[{ value: 'before', label: 'One row' }, { value: 'after', label: 'flex-wrap: wrap' }]}
  />
  <div class="sw__row">
    <div class="sw__phone" bind:clientWidth={room} style="--sw-scale:{scale}">
      <iframe bind:this={frame} title="A docs page in a 360 px phone" onload={check}></iframe>
    </div>
    <div class="sw__out" aria-live="polite">
      <p class="sw__w"><span>Page width</span> <strong>{width || '…'} px</strong> <span>in a 360 px phone</span></p>
      {#if sideways}
        <p class="sw__hit"><strong>sideways-scroll</strong> {sideways.measured}</p>
        <p class="sw__fix">{sideways.fix}</p>
        {#if others}<p class="sw__more">{others} gutter finding{others === 1 ? '' : 's'} {others === 1 ? 'follows' : 'follow'} from the same cause.</p>{/if}
      {:else if findings}
        <p class="sw__ok"><strong>No findings.</strong> The page is as wide as the phone.</p>
      {/if}
      <Button variant="outlined" size="sm" onclick={check}>Check again</Button>
    </div>
  </div>
</div>

<style>
  /* The phone is 360 px wide, always: the detector measures the frame's own viewport. The demo is a flex item of the
     live stage; a size container has no content width, so it takes the stage's width itself. */
  .sw { --ca-sw-phone-w: 360px; --ca-sw-phone-h: 300px; display: grid; gap: var(--ca-space-4); container-type: inline-size; inline-size: 100%; }
  .sw__row { display: grid; gap: var(--ca-space-4); grid-template-columns: minmax(0, 1fr); }
  /* Side by side only when the demo's own column holds the phone and a readable result. */
  @container (min-width: 600px) { .sw__row { grid-template-columns: var(--ca-sw-phone-w) minmax(0, 1fr); } }
  .sw__phone { inline-size: 100%; max-inline-size: var(--ca-sw-phone-w); block-size: calc(var(--ca-sw-phone-h) * var(--sw-scale)); overflow: hidden; border: var(--ca-border-width) solid var(--ca-outline-default); border-radius: var(--ca-radius-lg); }
  .sw__phone iframe { inline-size: var(--ca-sw-phone-w); block-size: var(--ca-sw-phone-h); border: 0; transform: scale(var(--sw-scale)); transform-origin: 0 0; }
  .sw__out { display: grid; align-content: start; gap: var(--ca-space-2); min-inline-size: 0; }
  .sw__out p { margin: 0; overflow-wrap: anywhere; }
  .sw__w strong { font-family: var(--ca-font-mono); font-size: var(--ca-font-size-h5); }
  .sw__w span, .sw__more, .sw__fix { color: var(--ca-text-secondary); }
  .sw__hit strong { color: var(--ca-semantic-error); margin-inline-end: var(--ca-space-1); }
  .sw__ok strong { color: var(--ca-semantic-success); }
  .sw__out :global(.ca-btn) { justify-self: start; }
</style>
