<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { routed } from '../../utils/route-link.js';
  import Avatar from '../Avatar/Avatar.svelte';
  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    class?: string;
    name: string;
    email?: string;
    /** Second line when it is not an email: the order number, the company. */
    note?: string;
    /** The name is a link to the record. In a `TableRow` with the same `href` the whole row opens it. */
    href?: string;
    src?: string;
    size?: 'sm' | 'md';
  }
  let { class: className = '', name, email, note, href, src, size = 'sm', ...rest }: Props = $props();
</script>

<div {...rest} class="ca-user-cell {className}">
  <Avatar alt={name} {src} {size} decorative />
  <div class="ca-user-cell__info">
    {#if href}<a class="ca-user-cell__name" href={linkUrl(href, 'UserCell')} onclick={routed()}>{name}</a>{:else}<span class="ca-user-cell__name">{name}</span>{/if}
    {#if note ?? email}<span class="ca-user-cell__email">{note ?? email}</span>{/if}
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-user-cell {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2-5);
    }
    .ca-user-cell__info {
      display: flex;
      flex-direction: column;
      gap: var(--ca-border-width);
      min-width: 0;
    }
    .ca-user-cell__name {
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    a.ca-user-cell__name { text-decoration: none; }
    /* The whole cell is the target of the link: a 19px line of text is not one under a finger (#2278). */
    .ca-user-cell:has(a.ca-user-cell__name) { position: relative; }
    a.ca-user-cell__name::after { content: ''; position: absolute; inset: 0; }
    @media (pointer: coarse) {
      .ca-user-cell:has(a.ca-user-cell__name) { min-block-size: var(--ca-touch-target); }
    }
    a.ca-user-cell__name:hover { text-decoration: underline; }
    .ca-user-cell__email {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
}
</style>
