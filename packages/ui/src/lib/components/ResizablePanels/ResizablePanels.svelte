<script lang="ts">
  import { onMount, setContext, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { controlled, fromDefaults, rounded, save, stored } from './layout-store.js';
  import './resizable-panels.css';
  import { fit, moveBoundary, resolveSpecs, SPLITTER_KEY, type PanelSpec, type SplitterContext } from './splitter.js';

  /**
   * ResizablePanels — a group of panels split by draggable, keyboard-operable window splitters.
   *
   * <ResizablePanels label="Editor" persist="editor-layout">
   *   <ResizablePanel id="files" defaultSize={25} minSize={15}>…</ResizablePanel>
   *   <ResizableHandle label="Resize files" />
   *   <ResizablePanel id="editor" defaultSize={75}>…</ResizablePanel>
   * </ResizablePanels>
   *
   * Sizes are percentages of the group and always add up to 100. Give the group a height (or put it
   * in a sized parent): it fills its container. Each `ResizableHandle` is a WAI-ARIA window
   * splitter (`role="separator"`, focusable) that moves the boundary between its two neighbours.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'aria-label'> {
    /** `horizontal` puts panels side by side, `vertical` stacks them. @default 'horizontal' */
    direction?: 'horizontal' | 'vertical';
    /** Accessible name of the group. */
    label?: string;
    /**
     * Bindable: the sizes in percent, in panel order. Pass them to drive the layout from your own store (restore it,
     * reset it from a menu); they apply at once, without an animation. Without them the layout starts from `persist`,
     * else the panels' `defaultSize`.
     */
    sizes?: number[];
    /** `localStorage` key: the layout is saved there when a drag or key press settles and restored on mount. Omit it to keep nothing. */
    persist?: string;
    /** Called with the sizes (percent, in panel order) when a drag or key press settles. */
    onlayout?: (sizes: number[]) => void;
    /** Called with the sizes on every step of a drag or key press, before it settles (a native view resized in the same frame). */
    onlayoutchange?: (sizes: number[]) => void;
    /**
     * Called when the panels' minimums stop (or start again) fitting the group, which then also carries
     * `data-overflow`: the cue to switch to a drawer or master/detail, decided by the group's own size (#996).
     */
    onoverflow?: (overflow: boolean) => void;
    class?: string;
    children?: Snippet;
  }

  let {
    direction = 'horizontal',
    label,
    sizes = $bindable(),
    persist,
    onlayout,
    onlayoutchange,
    onoverflow,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  let root = $state<HTMLElement>();
  let specs = $state<PanelSpec[]>([]);
  /** The layout in use; `sizes` (the prop) mirrors it both ways. */
  let layout = $state<number[]>([]);
  // Each panel's `defaultSize`.
  const initial = new Map<string, number>();
  let dragging = $state(false);
  // The px the panels share on the main axis (the group minus its handles): px limits are resolved against it.
  let extent = $state(0);
  function measure() {
    if (!root) return;
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return direction === 'horizontal' ? r.width : r.height;
    };
    const handles = [...root.querySelectorAll('[role="separator"]')].reduce((sum, h) => sum + box(h), 0);
    extent = Math.max(0, box(root) - handles);
  }
  $effect(() => {
    if (!root) return;
    void direction;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  });

  const limits = $derived(resolveSpecs(specs, extent));
  const overflow = $derived(extent > 0 && limits.reduce((sum, s) => sum + s.min, 0) > 100 + 1e-6);

  // A size change of the group (or a new panel) can leave a panel under its px minimum: fit the sizes again.
  $effect(() => {
    const next = fit(untrack(() => layout), limits);
    if (next.some((n, i) => Math.abs(n - (untrack(() => layout)[i] ?? 0)) > 1e-6)) setLayout(next);
  });

  let reported = false;
  $effect(() => {
    if (overflow === reported) return;
    reported = overflow;
    untrack(() => onoverflow?.(overflow));
  });

  function setLayout(next: number[]) {
    layout = next;
    sizes = rounded(next);
  }

  // The app wrote `sizes` (restore, reset): apply it when it differs from the layout in use.
  $effect(() => {
    const next = controlled(sizes, specs);
    if (next && next.some((n, i) => Math.abs(n - (untrack(() => layout)[i] ?? 0)) > 0.005)) layout = next;
  });

  function seed(next: PanelSpec[]) {
    // The app's sizes win, then a stored layout naming exactly these panels, then the defaults.
    setLayout(controlled(untrack(() => sizes), next) ?? stored(persist, next) ?? fromDefaults(next.map((s) => initial.get(s.id) ?? NaN)));
  }

  // Panels mount before the group: lay them out once all are in (one by one, the app's `sizes` were lost).
  let mounted = false;
  onMount(() => {
    mounted = true;
    seed(specs);
  });
  let rendered = 0; // Render order of the panels: the order of `sizes`.

  function emit() {
    const out = rounded(layout);
    onlayout?.(out);
    if (persist) save(persist, specs, out);
  }

  const ctx: SplitterContext = {
    get direction() {
      return direction;
    },
    register(spec, start) {
      initial.set(spec.id, start);
      specs = [...specs, spec];
      if (mounted) seed(specs);
      return () => {
        specs = specs.filter((s) => s.id !== spec.id);
        initial.delete(spec.id);
        seed(specs);
      };
    },
    start: (defaultSize) => untrack(() => sizes)?.[rendered++] ?? defaultSize,
    size: (id) => layout[specs.findIndex((s) => s.id === id)],
    panelId: (i) => specs[i]?.id,
    panelDomId: (i) => {
      const id = specs[i]?.id;
      return id === undefined ? undefined : root?.querySelector<HTMLElement>(`[data-panel-id="${CSS.escape(id)}"]`)?.id;
    },
    bounds(i) {
      const a = specs[i];
      const b = specs[i + 1];
      if (!a || !b) return { min: 0, max: 100 };
      const la = limits[i] ?? a;
      const lb = limits[i + 1] ?? b;
      const pair = (layout[i] ?? 0) + (layout[i + 1] ?? 0);
      return { min: Math.max(la.min, pair - lb.max), max: Math.min(la.max, pair - lb.min) };
    },
    value: (i) => layout[i] ?? 0,
    resizeTo(i, percent, settle) {
      setLayout(moveBoundary(layout, limits, i, percent));
      onlayoutchange?.(rounded(layout));
      if (settle) emit();
    },
    commit: emit,
    extent() {
      const r = root?.getBoundingClientRect();
      return (direction === 'horizontal' ? r?.width : r?.height) ?? 0;
    },
    handleIndex(el) {
      const all = root ? Array.from(root.querySelectorAll('[role="separator"]')) : [];
      return all.indexOf(el);
    },
  };
  setContext<SplitterContext>(SPLITTER_KEY, ctx);

  /** A styling hook the handles call: no text selection while one holds the pointer. */
  export function setDragging(v: boolean) {
    dragging = v;
  }
</script>

<div
  {...rest}
  bind:this={root}
  role="group"
  aria-label={label}
  class="ca-resizable {className}"
  data-direction={direction}
  data-dragging={dragging ? '' : undefined}
  data-overflow={overflow ? '' : undefined}
>
  {@render children?.()}
</div>
