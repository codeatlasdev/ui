<script lang="ts">
  /**
   * MoodCheckin: how are you, in one tap. Five tiles, each with a face, a word and a tone, as a radio group (arrows
   * move and select). Tapping the chosen one clears it. "Share with the team" is off until the person turns it on.
   * A rejected `onchange` puts the saved answer back and says so.
   *
   *   <MoodCheckin value={today.mine} onchange={(value, share) => save(value, share)} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { moodCheckin } from '../../i18n/groups/moodCheckin.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Switch from '../Switch/Switch.svelte';
  import { type MoodItem, moodSteps } from './mood.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onchange'> {
    /** The saved step. */
    value?: string;
    /** `value` is `undefined` when the answer was cleared. Return a promise to show the save. */
    onchange: (value: string | undefined, share: boolean) => void | Promise<unknown>;
    /** The steps, worst first. Default: Awful to Great. */
    items?: MoodItem[];
    /** Starting position of "Share with the team". */
    share?: boolean;
    /** The question. Default: "How are you today?". */
    label?: string;
    disabled?: boolean;
    class?: string;
  }

  let { value, onchange, items, share = false, label, disabled = false, class: className = '', ...rest }: Props = $props();

  const t = useMessages(moodCheckin);
  const uid = $props.id();
  const steps = $derived(items ?? moodSteps(t().moodCheckin.steps));
  // What is on screen: the saved answer, or the one on its way.
  let shown = $derived(value);
  let shared = $state(untrack(() => share));
  let saving = $state(false);
  let failed = $state(false);
  let request = 0;

  async function save(next: string | undefined) {
    const before = shown;
    const mine = ++request;
    shown = next;
    failed = false;
    saving = true;
    try {
      await onchange(next, shared);
    } catch {
      if (mine !== request) return;
      shown = before;
      failed = true;
    } finally {
      if (mine === request) saving = false;
    }
  }

  const tab = $derived(Math.max(0, steps.findIndex((s) => s.value === shown)));

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLElement }, at: number) {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const by = { ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    const to = (at + by + steps.length) % steps.length;
    (e.currentTarget.parentElement!.children[to] as HTMLElement).focus();
    void save(steps[to]!.value);
  }
</script>

<div {...rest} class="ca-mood {className}" aria-busy={saving || undefined}>
  <p class="ca-mood__question" id="{uid}-q">{label ?? t().moodCheckin.question}</p>
  <div class="ca-mood__scale" role="radiogroup" aria-labelledby="{uid}-q" style="--ca-mood-steps:{steps.length}">
    {#each steps as step, i (step.value)}
      {@const Icon = step.icon}
      <button
        type="button"
        role="radio"
        class="ca-mood__step"
        data-tone={step.tone}
        aria-checked={shown === step.value}
        tabindex={tab === i ? 0 : -1}
        {disabled}
        onclick={() => save(shown === step.value ? undefined : step.value)}
        onkeydown={(e) => onkeydown(e, i)}
      >
        <Icon size={28} />
        <span class="ca-mood__word">{step.label}</span>
      </button>
    {/each}
  </div>
  <Switch label={t().moodCheckin.share} description={t().moodCheckin.shareNote} {disabled} bind:checked={shared} onchange={() => shown !== undefined && save(shown)} />
  {#if failed}
    <p class="ca-mood__status ca-mood__status--error" role="alert">{t().moodCheckin.failed}</p>
  {:else}
    <p class="ca-mood__status" role="status">{shown === undefined ? '' : shared ? t().moodCheckin.shared : t().moodCheckin.private}</p>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-mood { display: flex; flex-direction: column; gap: var(--ca-space-3); min-width: 0; max-width: var(--ca-mood-max-width, calc(var(--ca-space-24) * 5)); }
    .ca-mood__question { margin: 0; font-size: var(--ca-font-size-body1); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
    .ca-mood__scale { display: grid; grid-template-columns: repeat(var(--ca-mood-steps), minmax(0, 1fr)); gap: var(--ca-space-1-5); }
    .ca-mood__step {
      --ca-mood-tone: var(--ca-text-secondary);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ca-space-1);
      min-width: var(--ca-touch-target);
      min-height: var(--ca-touch-target);
      padding: var(--ca-space-2) var(--ca-space-0-5);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      color: var(--ca-text-secondary);
      font: inherit;
      -webkit-tap-highlight-color: transparent;
    }
    .ca-mood__step :global(svg) { color: var(--ca-mood-tone); }
    .ca-mood__step[data-tone='danger'] { --ca-mood-tone: var(--ca-semantic-error); }
    .ca-mood__step[data-tone='warning'] { --ca-mood-tone: var(--ca-semantic-warning); }
    .ca-mood__step[data-tone='info'] { --ca-mood-tone: var(--ca-semantic-info); }
    .ca-mood__step[data-tone='success'] { --ca-mood-tone: var(--ca-semantic-success); }
    .ca-mood__step[aria-checked='true'] {
      border-color: var(--ca-mood-tone);
      border-width: var(--ca-border-width-strong);
      background: color-mix(in oklab, var(--ca-mood-tone) 14%, var(--ca-surface-raised));
      color: var(--ca-text-primary);
      font-weight: var(--ca-font-weight-semibold);
    }
    .ca-mood__step:disabled { opacity: var(--ca-mood-disabled-opacity, 0.5); }
    .ca-mood__word { max-width: 100%; overflow: hidden; text-overflow: ellipsis; font-size: var(--ca-font-size-caption); }
    .ca-mood__status { margin: 0; min-height: 1lh; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
    .ca-mood__status--error { color: var(--ca-semantic-error); }
    @media (forced-colors: active) { .ca-mood__step[aria-checked='true'] { outline: var(--ca-border-width-strong) solid Highlight; } }
}
</style>
