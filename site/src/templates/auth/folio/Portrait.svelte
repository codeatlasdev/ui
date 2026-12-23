<!-- A drawn portrait in the chosen accent, standing in for the photo added later. -->
<svg viewBox="0 0 48 48" class="folio-face" aria-hidden="true">
  <circle cx="24" cy="24" r="24" class="back" />
  <path d="M8 43q2-13 16-13t16 13a24 24 0 0 1-32 0Z" class="ink" />
  <circle cx="24" cy="20" r="9" class="skin" />
  <path d="M14 20q0-12 11-11t9 10q-9 0-13-6q-2 5-7 7Z" class="ink" />
</svg>

<style>
  .folio-face { --folio-face-size: var(--ca-space-16); width: var(--folio-face-size); height: var(--folio-face-size); flex: none; }
  .back { fill: var(--folio-accent); }
  .ink { fill: var(--ca-text-primary); }
  .skin { fill: var(--ca-surface-raised); }
</style>
