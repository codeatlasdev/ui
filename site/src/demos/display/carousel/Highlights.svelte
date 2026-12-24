<script lang="ts">
  import { Carousel, CarouselItem } from '@codeatlasdev/ui';

  const slides = [
    ['Book online', 'Customers pick a day and a drop-off time.'],
    ['Track the job', 'A message goes out when the bike is on the stand.'],
    ['Pay on pickup', 'Card or bank transfer, receipt by email.'],
    ['Come back', 'A reminder for the next service in six months.'],
  ];
  let index = $state(0);
</script>

<div class="frame">
  <Carousel label="Product highlights" bind:index>
    {#each slides as [title, text] (title)}
      <CarouselItem><div class="slide"><strong>{title}</strong><span>{text}</span></div></CarouselItem>
    {/each}
  </Carousel>
</div>
<p class="note">Slide {index + 1} of {slides.length}. Swipe, use the buttons, or focus the carousel and press the arrow keys.</p>

<style>
  .frame { max-width: 28rem; }
  .slide {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--ca-space-2);
    padding-inline: var(--ca-space-4);
    text-align: center;
    height: 9rem;
    margin-inline: var(--ca-space-1);
    border-radius: var(--ca-radius-md);
    background: var(--ca-surface-sunken);
    color: var(--ca-text-primary);
    }
  .slide strong { font-size: var(--ca-font-size-h4); }
  .slide span { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .note { margin: var(--ca-space-2) 0 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
</style>
