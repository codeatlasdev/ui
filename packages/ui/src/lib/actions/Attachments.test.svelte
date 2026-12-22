<script lang="ts">
  import { clickOutside, clipboard, keyboardAware, longpress, scrollFocusable, swipeAction } from './index.js';
  import { mask } from '../forms/mask.js';
  import { liveFlash } from '../motion/flash.js';

  /** Both spellings on real elements, so svelte-check types them and the compiler runs them. */
  let { log, duration = 500, total = 1 }: { log: (what: string) => void; duration?: number; total?: number } = $props();
</script>

<div data-id="attach" {@attach longpress({ duration, onlongpress: (e) => log(`attach ${e.detail.x}`) })}></div>
<!-- svelte-ignore action_deprecated -->
<div data-id="use" use:longpress={duration} onlongpress={(e) => log(`use ${e.detail.x}`)}></div>
<div data-id="both" {@attach scrollFocusable()} {@attach keyboardAware()} {@attach clickOutside(() => log('outside'))}></div>
<!-- svelte-ignore action_deprecated -->
<div data-id="legacy" use:scrollFocusable use:keyboardAware></div>
<ul>
  <li {@attach swipeAction({ onswipeaction: (e) => log(`swipe ${e.detail.source}`) })}><button data-ca-swipe-fallback>Archive</button></li>
</ul>
<button {@attach clipboard({ text: 'copied', oncopy: (e) => log(`copy ${e.detail}`) })}>Copy</button>
<input aria-label="CPF" {@attach mask((raw) => raw.replace(/\D/g, ''))} />
<output {@attach liveFlash(() => total)}>{total}</output>
