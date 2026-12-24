<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { releaseNotes } from '../../i18n/groups/releaseNotes.js';
  import SearchField from '../SearchField/SearchField.svelte';
  import { filterReleases, groupByDate, type ReleaseNote } from './release-notes.js';
  import { dateFormatter } from '../../utils/intl.js';
  import './release-notes.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    /** The releases, in any order: they are grouped by date, the newest day first. */
    releases: ReleaseNote[];
    /** A search box above the list: version, title, body and changes, no case, no accents. */
    searchable?: boolean;
    /** Bindable search text. */
    query?: string;
    /** Default: the language of the I18nProvider. */
    locale?: string;
    /** Heading level of a date (2 to 5); a release title is one level below. Default 3. */
    headingLevel?: 2 | 3 | 4 | 5;
    class?: string;
  }

  let { releases, searchable = false, query = $bindable(''), locale, headingLevel = 3, class: className = '', ...rest }: Props = $props();

  const t = useMessages(releaseNotes);
  const lang = useLocale();
  const groups = $derived(groupByDate(filterReleases(releases, query)));
  const dayHead = $derived(`h${headingLevel}`);
  const releaseHead = $derived(`h${headingLevel + 1}`);

  // A date-only string is read at noon UTC and printed in UTC, so no zone moves its day.
  const day = (iso: string) =>
    dateFormatter(locale ?? lang(), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
</script>

<div {...rest} class="ca-releases {className}">
  {#if searchable}
    <SearchField bind:value={query} debounce={0} label={t().releaseNotes.search} count={groups.reduce((n, g) => n + g.releases.length, 0)} />
  {/if}
  {#if groups.length}
    <ol class="ca-releases__groups">
      {#each groups as group (group.date)}
        <li class="ca-releases__group">
          <svelte:element this={dayHead} class="ca-releases__date"><time datetime={group.date}>{day(group.date)}</time></svelte:element>
          <ul class="ca-releases__list">
            {#each group.releases as r (r.version)}
              <li class="ca-releases__release">
                <div class="ca-releases__head">
                  <span class="ca-releases__version">{r.version}</span>
                  {#if r.title}<svelte:element this={releaseHead} class="ca-releases__title">{r.title}</svelte:element>{/if}
                </div>
                {#if r.body}<p class="ca-releases__body">{r.body}</p>{/if}
                {#if r.changes?.length}
                  <ul class="ca-releases__changes">
                    {#each r.changes as c}
                      <li class="ca-releases__change">
                        {#if c.type && Object.hasOwn(t().releaseNotes, c.type)}<span class="ca-releases__type" data-type={c.type}>{t().releaseNotes[c.type]}</span>{/if}
                        <span>{c.text}</span>
                      </li>
                    {/each}
                  </ul>
                {/if}
              </li>
            {/each}
          </ul>
        </li>
      {/each}
    </ol>
  {:else}
    <p class="ca-releases__empty">{query.trim() ? t().releaseNotes.noMatch(query.trim()) : t().releaseNotes.empty}</p>
  {/if}
</div>
