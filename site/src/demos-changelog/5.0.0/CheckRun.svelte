<script lang="ts">
  // The library's own detectors, run on a small app screen in a 360px frame. The screen is plain HTML on purpose:
  // the detectors read any rendered page, not only ours. "Before" carries seven mistakes an AI commonly makes;
  // "After" is the same screen with each fix the finding names. Nothing here is mocked: `detect` is the function an
  // agent's `audit_screen` call and `codeatlas-ui audit` run, and `explain` adds the registry's Check, Why and Fix.
  import { Button, SegmentedControl } from '@codeatlasdev/ui';
  import { explain } from '@codeatlasdev/ui/rules';
  import { detect } from '@codeatlasdev/ui/testing/detectors';
  import { onMount } from 'svelte';

  const BASE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html{color-scheme:light}body{margin:0;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1c1b19;background:#f5f4f0}
header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 16px;background:#fff;border-bottom:1px solid #e2dfd8}
h1{margin:0;font-size:19px;letter-spacing:-.01em}
.btn{height:36px;padding:0 14px;border:0;border-radius:8px;background:#b4410c;color:#fff;font:600 14px/1 system-ui,sans-serif}
main{padding:12px 16px 24px}
[role=tablist]{display:flex;gap:6px}
[role=tab]{height:32px;padding:0 12px;border:1px solid #d6d2c8;border-radius:16px;background:#fff;font:500 13px/1 system-ui,sans-serif;color:#1c1b19}
[role=tab][aria-selected=true]{background:#1c1b19;border-color:#1c1b19;color:#fff}
.card{background:#fff;border:1px solid #e2dfd8;border-radius:10px;padding:12px}
.sum{display:flex;justify-content:space-between;align-items:baseline}
.sum b{font-size:22px}
ul{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:8px}
li{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e2dfd8;border-radius:10px;padding:10px 12px}
.who{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.amt{margin-left:auto;font-weight:600}
.note{margin:16px 0 0;font-size:13px;color:#57534b}
</style></head><body>`;

  // Seven mistakes, one per detector, each the shape an agent tends to write.
  const BEFORE = `${BASE}
<header><h1>order_list</h1><div style="display:flex;gap:8px;align-items:center"><span class="badge" style="display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:8px;background:#d9f2e1;color:#14532d;font-weight:600">Synced</span><button class="btn">New order</button></div></header>
<main>
<div role="tablist" aria-label="Status"><button role="tab" aria-selected="true" aria-controls="p">Open</button><button role="tab" aria-selected="false">Paid</button><button role="tab" aria-selected="false">Late</button></div>
<div role="tabpanel" id="p" style="margin-top:2px">
<div class="card sum"><span>This week</span><b>R$ 12,480.00</b></div>
<div class="card" style="margin-top:-22px;position:relative;background:#fbfaf7">Due today: 3 orders</div>
<ul>
<li><span class="who" style="width:96px">Marina Albuquerque Ltda.</span><span class="amt">R$ 1,284.00</span></li>
<li><span class="who" style="width:96px">Oficina Norte</span><span class="amt">R$ 312.50</span></li>
<li><span class="who" style="width:96px">Casa Verde Paisagismo</span><span class="amt">R$ 7,990.00</span></li>
</ul>
</div>
</main>
<p class="note" style="padding:0 4px">Totals include orders paid by card on delivery.</p>
</body></html>`;

  // The same screen with the fix each finding names.
  const AFTER = `${BASE}
<style>body{font-variant-numeric:tabular-nums}</style>
<header><h1>Orders</h1><div style="display:flex;gap:8px;align-items:center"><span class="badge" style="display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:11px;background:#d9f2e1;color:#14532d;font-size:12px">Synced</span><button class="btn">New order</button></div></header>
<main>
<div role="tablist" aria-label="Status"><button role="tab" aria-selected="true" aria-controls="p">Open</button><button role="tab" aria-selected="false">Paid</button><button role="tab" aria-selected="false">Late</button></div>
<div role="tabpanel" id="p" style="margin-top:12px">
<div class="card sum"><span>This week</span><span><b>R$ 12,480.00</b> <small style="color:#14532d">+4% vs last week</small></span></div>
<div class="card" style="margin-top:8px;background:#fbfaf7">Due today: 3 orders</div>
<ul>
<li><span class="who" style="flex:1;min-width:0">Marina Albuquerque Ltda.</span><span class="amt">R$ 1,284.00</span></li>
<li><span class="who" style="flex:1;min-width:0">Oficina Norte</span><span class="amt">R$ 312.50</span></li>
<li><span class="who" style="flex:1;min-width:0">Casa Verde Paisagismo</span><span class="amt">R$ 7,990.00</span></li>
</ul>
</div>
<p class="note">Totals include orders paid by card on delivery.</p>
</main>
</body></html>`;

  // `cls` and `focus-after-tap` need a page that is loading or a keyboard to press: they are the runner's.
  const ONLY = [
    'empty-band', 'gutter', 'sibling-overlap', 'raw-text', 'action-hierarchy', 'stretched-card', 'lonely-kpi',
    'repeated-empty', 'label-measure', 'control-wrap', 'glued-panel', 'optical-center', 'long-connector',
    'row-alignment', 'proportional-digits', 'truncated-with-room', 'edge-mismatch', 'tight-stack', 'status-as-action',
  ];

  type Shown = ReturnType<typeof explain> & { severity: 'error' | 'warn'; selector?: string };

  let version = $state<'before' | 'after'>('before');
  let frame = $state<HTMLIFrameElement>();
  let findings = $state<Shown[] | null>(null);
  let running = $state(false);
  let ms = $state(0);
  let hovered = $state<number | null>(null);
  // The frame is a 360px phone, always: the detectors measure its own viewport. On a narrower stage it is drawn
  // scaled down to fit, never cut, and the box it sits in shrinks with it.
  let room = $state(360);
  const scale = $derived(Math.min(1, room / 360));

  const errors = $derived(findings?.filter((f) => f.severity === 'error').length ?? 0);
  const warns = $derived(findings?.filter((f) => f.severity === 'warn').length ?? 0);

  // `detect` accepts any page-like object with `evaluate`: here it evaluates inside the frame's own window, the
  // way Playwright evaluates in a page. The detector functions are self-contained for exactly that reason.
  function framePage(win: Window) {
    const run = (win as unknown as { Function: FunctionConstructor }).Function;
    return {
      evaluate: (fn: (a: never) => unknown, arg?: unknown) =>
        Promise.resolve(run('a', `return (${fn.toString()})(a)`)(arg)),
      keyboard: { press: async () => {} },
    };
  }

  async function check() {
    const win = frame?.contentWindow;
    if (!win || running) return;
    running = true;
    hovered = null;
    const t = performance.now();
    try {
      const raw = await detect(framePage(win), { only: ONLY });
      findings = raw.map((f) => ({ ...explain(f), severity: f.severity, selector: f.selector }));
    } finally {
      ms = Math.round(performance.now() - t);
      running = false;
    }
  }

  function load() {
    findings = null;
    if (frame) frame.srcdoc = version === 'before' ? BEFORE : AFTER;
  }

  // Outline the element a finding points at, inside the frame, while the finding is hovered or focused.
  $effect(() => {
    const doc = frame?.contentDocument;
    if (!doc) return;
    doc.querySelectorAll('[data-ca-hit]').forEach((el) => el.removeAttribute('data-ca-hit'));
    const f = hovered === null ? null : findings?.[hovered];
    if (!f?.selector) return;
    let el: Element | null = null;
    try {
      el = doc.querySelector(f.selector);
    } catch {
      el = null;
    }
    el?.setAttribute('data-ca-hit', '');
  });

  function onload() {
    const doc = frame?.contentDocument;
    if (!doc) return;
    const s = doc.createElement('style');
    s.textContent = '[data-ca-hit]{outline:3px solid #d92d20!important;outline-offset:2px}';
    doc.head.append(s);
    void check();
  }

  onMount(load);
</script>

<div class="cr" bind:clientWidth={room}>
  <div class="cr__screen">
    <div class="cr__bar">
      <SegmentedControl
        size="sm"
        aria-label="Which screen"
        bind:value={version}
        onchange={load}
        items={[
          { value: 'before', label: 'As the AI wrote it' },
          { value: 'after', label: 'After the fixes' },
        ]}
      />
    </div>
    <div class="cr__fit" style="--s:{scale}">
      <iframe bind:this={frame} {onload} title="An orders screen, 360 px wide, checked by the detectors" class="cr__frame" width="360" height="520"></iframe>
    </div>
  </div>

  <div class="cr__out" aria-live="polite" aria-busy={running}>
    <div class="cr__head">
      <p class="cr__count">
        {#if findings === null}
          Checking…
        {:else if findings.length === 0}
          <strong class="cr__clean">0 findings.</strong> The screen is clean.
        {:else}
          <strong>{errors} {errors === 1 ? 'error' : 'errors'}</strong>{#if warns}, {warns} {warns === 1 ? 'warning' : 'warnings'}{/if}
        {/if}
      </p>
      <Button size="sm" variant="outlined" loading={running} onclick={check}>Run the check again</Button>
    </div>
    {#if findings !== null}
      <p class="cr__meta">19 detectors, measured in the frame in {ms} ms. Hover a finding to outline it.</p>
    {/if}
    {#if findings?.length}
      <ol class="cr__list">
        {#each findings as f, i (f.rule + i)}
          <li
            class="cr__item"
            data-sev={f.severity}
            onmouseenter={() => (hovered = i)}
            onmouseleave={() => (hovered = null)}
          >
            <button type="button" class="cr__hit" onfocus={() => (hovered = i)} onblur={() => (hovered = null)}>
              <span class="cr__sev">{f.severity === 'error' ? 'Error' : 'Warning'}</span>
              <code>{f.rule}</code>
            </button>
            <p class="cr__measured">{f.measured}</p>
            <p class="cr__fix"><strong>Fix.</strong> {f.fix}</p>
          </li>
        {/each}
      </ol>
    {/if}
  </div>
</div>

<style>
  .cr {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--ca-space-6);
    inline-size: 100%;
    text-align: start;
  }
  @media (min-width: 900px) {
    .cr {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: start;
    }
  }
  .cr__screen {
    display: grid;
    gap: var(--ca-space-3);
    justify-items: start;
    min-inline-size: 0;
    max-inline-size: 360px;
  }
  .cr__fit {
    inline-size: calc(360px * var(--s));
    block-size: calc(520px * var(--s));
  }
  .cr__frame {
    display: block;
    inline-size: 360px;
    block-size: 520px;
    border: 0;
    border-radius: var(--ca-radius-md);
    outline: var(--ca-border-width) solid var(--ca-outline-default);
    background: #f5f4f0;
    transform: scale(var(--s));
    transform-origin: top left;
  }
  .cr__out {
    display: grid;
    gap: var(--ca-space-3);
    align-content: start;
    min-inline-size: 0;
  }
  .cr__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-3);
  }
  .cr__count {
    margin: 0;
    font-size: var(--ca-font-size-lg);
    font-variant-numeric: tabular-nums;
  }
  .cr__clean {
    color: var(--ca-semantic-success-text, var(--ca-text-primary));
  }
  .cr__meta {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
    font-variant-numeric: tabular-nums;
  }
  /* As tall as the screen beside it on a wide layout; the findings scroll inside, the page does not grow. */
  .cr__list {
    display: grid;
    align-content: start;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
    border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
  }
  @media (min-width: 900px) {
    .cr__list {
      max-block-size: 26rem;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
  }
  .cr__item {
    display: grid;
    gap: var(--ca-space-1);
    padding: var(--ca-space-3) 0 var(--ca-space-3) var(--ca-space-3);
    border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-inline-start: 3px solid var(--ca-semantic-error);
  }
  .cr__item[data-sev='warn'] {
    border-inline-start-color: var(--ca-semantic-warning);
  }
  .cr__hit {
    display: inline-flex;
    align-items: baseline;
    gap: var(--ca-space-2);
    justify-self: start;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
  }
  .cr__sev {
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-font-weight-semibold);
    text-transform: uppercase;
    letter-spacing: var(--ca-overline-tracking);
    color: var(--ca-text-secondary);
  }
  .cr__hit code {
    font-family: var(--ca-font-mono);
    font-weight: var(--ca-font-weight-semibold);
  }
  .cr__measured,
  .cr__fix {
    margin: 0;
    font-size: var(--ca-font-size-body2);
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .cr__fix {
    color: var(--ca-text-secondary);
  }
</style>
