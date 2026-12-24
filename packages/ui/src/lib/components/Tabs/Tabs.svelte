<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { type Snippet, untrack } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import { MediaQuery } from 'svelte/reactivity';
  import { BREAKPOINTS, mediaUp, type Breakpoint } from '../Layout/breakpoints.js';
  import type { Responsive } from '../Layout/layout.js';
  import { createIds, setTabsContext, type TabsOrientation, type TabsVariant } from './tabs-context.js';
  import { cueFor, soundBus, type SoundProp } from '../../utils/sound-bus.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'class' | 'children'> {
    value?:    string;
    onchange?: (v: string) => void;
    /**
     * Called before another tab is selected; `false` (or a promise of `false`) keeps the current tab and skips
     * `onchange`, e.g. to ask before a panel with unsaved changes unmounts. While a promise is pending, other
     * selections are ignored (#1075).
     */
    onbeforechange?: (next: string) => boolean | Promise<boolean>;
    /**
     * `automatic` (default): focusing a tab selects it. `manual`: arrows move focus and Enter, Space or a click
     * selects, so a focus a dialog gives back to a tab does not select it again (#1075).
     */
    activation?: 'automatic' | 'manual';
    /** `pill` fills the active tab on a glass list; `line` underlines it on a bare list (page headers). */
    variant?:  TabsVariant;
    /** The list stretches across its container and its hairline spans it (default: it hugs its tabs). */
    fill?:     boolean;
    /**
     * `vertical`: the tabs are a column beside the panel (sections of a record), arrows go up and down. On a phone
     * it stays a scrolling row. A value per breakpoint says when: `{ base: 'horizontal', lg: 'vertical' }`.
     * The server renders the `base` value.
     */
    orientation?: Responsive<TabsOrientation>;
    /** `equal`: tabs share the width of the list, which fills its container; long labels make it scroll. */
    sizing?:   'content' | 'equal';
    class?:    string;
    children?: Snippet;
    /** Plays `tab` when the user selects another tab (a cue name replaces it) when `@codeatlasdev/ui/sound` is on. */
    sound?:    SoundProp;
  }

  let { value = $bindable(), onchange, onbeforechange, activation = 'automatic', variant = 'pill', fill = false, orientation = 'horizontal', sizing = 'content', class: className = '', children, sound, ...rest }: Props = $props();

  const steps = $derived(
    typeof orientation === 'string'
      ? orientation === 'vertical'
        ? { base: 'horizontal' as const, sm: orientation }
        : { base: orientation }
      : orientation
  );
  const queries = $derived(
    (Object.keys(BREAKPOINTS) as Breakpoint[])
      .filter((bp) => steps[bp])
      .map((bp) => ({ value: steps[bp]!, query: new MediaQuery(mediaUp(bp)) }))
  );
  // Widest last: the last matching step wins, as in the layout props.
  const direction = $derived(queries.reduce((now, q) => (q.query.current ? q.value : now), steps.base ?? 'horizontal'));

  const base = $props.id();
  const ids = createIds(base);
  // Panels mounted per value (counted: a value may briefly have two during a keyed swap).
  const panels = new SvelteMap<string, number>();

  /** An async `onbeforechange` is answering: later selections wait for it, not race it. */
  let pending = false;

  function commit(next: string) {
    if (value === next) return;
    value = next;
    const cue = cueFor(sound, 'tab');
    if (cue) soundBus.emit(cue);
    onchange?.(next);
  }

  setTabsContext({
    ids,
    get value() {
      return value;
    },
    get variant() {
      return variant;
    },
    get fill() {
      return fill || sizing === 'equal';
    },
    get orientation() {
      return direction;
    },
    get sizing() {
      return sizing;
    },
    get activation() {
      return activation;
    },
    hasPanel: (v) => panels.has(v),
    // Called from TabsContent's $effect: read-modify-write untracked, or the effect would depend
    // on the map it writes and loop (effect_update_depth_exceeded).
    registerPanel(v) {
      untrack(() => panels.set(v, (panels.get(v) ?? 0) + 1));
      return () =>
        untrack(() => {
          const n = (panels.get(v) ?? 1) - 1;
          if (n > 0) panels.set(v, n);
          else panels.delete(v);
        });
    },
    select(next) {
      if (value === next || pending) return;
      const allowed = onbeforechange ? onbeforechange(next) : true;
      if (allowed instanceof Promise) {
        pending = true;
        allowed.then(
          (ok) => {
            pending = false;
            if (ok) commit(next);
          },
          () => (pending = false)
        );
      } else if (allowed) commit(next);
    },
  });
</script>

<div {...rest} class="ca-tabs {className}" data-orientation={direction} data-variant={variant}>
  {@render children?.()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-tabs) {
      display: flex;
      flex-direction: column;
      /* The tab list and its panel are two groups: room between them, so they do not read as one block. */
      gap: var(--ca-tabs-gap, var(--ca-space-3));
      width: 100%;
    }
    /* Vertical: a column of tabs beside the panel. */
    :global(.ca-tabs[data-orientation='vertical']) { flex-direction: row; align-items: flex-start; gap: var(--ca-tabs-gap, var(--ca-space-4)); }
    :global(.ca-tabs[data-orientation='vertical'] > .ca-tabs-content) { min-width: 0; }
}
</style>
