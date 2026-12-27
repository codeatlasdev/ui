<script lang="ts">
  import '../layer-text.css';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { toast as toastMessages } from '../../i18n/groups/toast.js';
  import { toast, type ToastHost, type ToastPosition } from '../../stores/toast.svelte.js';
  import { pageVisibility } from '../../stores/visibility.svelte.js';
  import { overModal } from '../../primitives/over-modal.js';
  import { glide, leave } from './toast-motion.js';
  import ToastItem from './ToastItem.svelte';
  const t = useMessages(toastMessages);

  interface Props {
    /** Names this Toaster: `toast(…, { toaster: 'board' })` shows there. A toast that names none goes to the default one. */
    id?: string;
    /** Stack inside the nearest positioned ancestor (`position: absolute`) instead of the viewport, so it follows a `data-preset` island. Default false. */
    inline?: boolean;
    /** Corner or edge of the default stack. A toast with its own `position` opens a second stack there. @default 'bottom-right' */
    position?: ToastPosition;
    /** Most toasts on screen at once, per Toaster (the oldest plain one is dropped past it). @default 3 */
    max?: number;
  }
  let { id, inline = false, position = 'bottom-right', max }: Props = $props();
  // A toast does not run out while the page is in the background (#662).
  $effect(() => pageVisibility.init());
  $effect(() => toast.setPageHidden(!pageVisibility.visible));
  // Each toast is shown by one Toaster (#2509), and `max` counts per Toaster.
  let host = $state.raw<ToastHost>();
  $effect(() => {
    const own: ToastHost = { id, inline, max };
    host = own;
    return toast.register(own);
  });
  const mine = $derived(host ? toast.items.filter((i) => toast.hostOf(i) === host) : []);

  // One stack per position in use: the default one always, the others only while they hold a toast.
  const stacks = $derived.by(() => {
    const of = (p: ToastPosition | undefined) => p ?? position;
    const used = [position, ...mine.map((i) => of(i.position))];
    return [...new Set(used)].map((pos) => ({ pos, items: mine.filter((i) => of(i.position) === pos) }));
  });
</script>

{#each stacks as stack (stack.pos)}
  <div
    class={['ca-toaster', `ca-toaster--${stack.pos}`, {
      'ca-toaster--top': stack.pos.startsWith('top'), 'ca-toaster--inline': inline,
    }]}
    {@attach inline ? undefined : overModal}
    role="region"
    aria-live="polite"
    aria-label={stack.pos === position ? t().toast.region : t().toast.regionAt(stack.pos)}
  >
    {#each stack.items as item (item.id)}
      <!-- Global: a toast with a position of its own takes its stack along, and still leaves in time. -->
      <div animate:glide out:leave|global>
        <ToastItem
          {item}
          onclose={() => toast.remove(item.id)}
          onpause={() => toast.pause(item.id)}
          onresume={() => toast.resume(item.id)}
        />
      </div>
    {/each}
  </div>
{/each}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-toaster {
      position: fixed;
      /* --ca-toaster-bottom moves the stack (a fixed footer of your own). Otherwise it clears every bar on the
         bottom edge (BottomNav, StickyActions, a consent banner): --ca-float-bottom, written by the bar registry (#1591). */
      bottom: var(--ca-toaster-bottom, max(var(--ca-space-6), calc(var(--ca-float-bottom, 0px) + var(--ca-space-3))));
      right: var(--ca-space-6);
      /* Over a modal it is a `[popover]` (over-modal.ts): not the browser's centred, bordered box. */
      top: auto;
      left: auto;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      overflow: visible;
      z-index: var(--ca-z-snackbar);
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      pointer-events: none;
      --ca-toaster-max-width: 380px;
      max-width: var(--ca-toaster-max-width);
      width: calc(100vw - 2 * var(--ca-space-6));
    }
    /* Positions: the default is the bottom right corner above; the others move one or both edges. */
    .ca-toaster--bottom-left,
    .ca-toaster--top-left { right: auto; left: var(--ca-space-6); }
    .ca-toaster--bottom-center,
    .ca-toaster--top-center { right: auto; left: 50%; transform: translateX(-50%); }
    .ca-toaster--top { bottom: auto; top: var(--ca-toaster-top, max(calc(var(--ca-safe-top) + var(--ca-space-6)), calc(var(--ca-float-top, 0px) + var(--ca-space-3)))); }
    @media (max-width: 899.98px) {
      /* Before the registry runs (no JS yet) the BottomNav's own size stands in for --ca-float-bottom (#722). */
      :global(body:has(.ca-bottom-nav):where(:not(:has([data-ca-shell])))) .ca-toaster:not(.ca-toaster--top) {
        bottom: var(--ca-toaster-bottom, max(var(--ca-space-6), calc(var(--ca-float-bottom, calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom))) + var(--ca-space-3))));
      }
    }
    /* A shell with `mobileBreakpoint` says which layout it shows, at any width (#1172). */
    :global(body:has([data-ca-shell='mobile'])) .ca-toaster:not(.ca-toaster--top) {
      bottom: var(--ca-toaster-bottom, max(var(--ca-space-6), calc(var(--ca-float-bottom, calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom))) + var(--ca-space-3))));
    }
    /* Keyboard open: iOS keeps the layout viewport full height, so the bottom of the screen (and the
       BottomNav) is behind the keyboard. Stack above it: the gap the viewport store publishes (#1108). */
    :global(:root[data-ca-keyboard]) .ca-toaster:not(.ca-toaster--inline):not(.ca-toaster--top) {
      bottom: calc(var(--ca-viewport-gap, 0px) + var(--ca-space-3));
    }
    .ca-toaster.ca-toaster--inline {
      position: absolute;
      width: calc(100% - 2 * var(--ca-space-6));
    }
}
</style>
