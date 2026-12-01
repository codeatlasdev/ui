<script lang="ts">
  import EventButton from './EventButton.svelte';
  import { longDay } from './format.js';
  import type { EventCalendarState } from './state.svelte.js';
  import { dayZone } from './zones.js';

  let { cal, helpId }: { cal: EventCalendarState; helpId: string } = $props();

  // Only the days that have something on them.
  const groups = $derived(cal.days.map((day) => ({ day, segs: cal.segments(day) })).filter((g) => g.segs.length));
</script>

{#if groups.length}
  <ol class="ca-evcal__agenda">
    {#each groups as { day, segs } (String(day))}
      <li class="ca-evcal__agenda-day" data-today={day.compare(cal.today) === 0 ? '' : undefined}>
        <h3 class="ca-evcal__agenda-head">{longDay(day, cal.locale, cal.tz)}</h3>
        <ul class="ca-evcal__agenda-list">
          {#each segs as seg (seg.span.event.id)}
            <li>
              <EventButton {cal} {seg} {helpId} startZone={dayZone(day)} drag={false} showTime />
              {#if seg.span.event.description}<p class="ca-evcal__agenda-desc">{seg.span.event.description}</p>{/if}
            </li>
          {/each}
        </ul>
      </li>
    {/each}
  </ol>
{:else}
  <p class="ca-evcal__empty">{cal.t.noEvents}</p>
{/if}
