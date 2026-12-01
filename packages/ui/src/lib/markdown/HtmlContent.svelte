<script lang="ts">
  /**
   * HtmlContent: renders HTML your own system wrote (a note, a CMS body, a legal text) with the prose
   * typography. The HTML is TRUSTED: it goes to the page as is. Never pass text a user or a model wrote
   * (use `Markdown` for that). Links that open a new tab get `rel="noopener noreferrer"`.
   */
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** Trusted HTML. */
    html: string;
    class?: string;
  }

  let { html, class: className = '', ...rest }: Props = $props();

  let node = $state<HTMLElement>();
  // After every render of `html`: a link that opens a new tab must not hand the page to its target.
  $effect(() => {
    html;
    for (const a of node?.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]') ?? []) {
      const rel = new Set(a.rel.split(/\s+/).filter(Boolean));
      rel.add('noopener');
      rel.add('noreferrer');
      a.rel = [...rel].join(' ');
    }
  });
</script>

<div {...rest} bind:this={node} class="ca-prose ca-html-content {className}">{@html html}</div>
