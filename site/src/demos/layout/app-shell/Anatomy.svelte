<div class="shell-diagram" role="img" aria-label="App shell anatomy: rail, panel and main content">
  <div class="shell-rail">
    <span class="shell-label">Rail<br />52px</span>
    <div class="rail-icons">
      {#each [0, 1, 2, 3] as i}
        <div class={['rail-icon', { 'rail-icon--active': i === 1 }]}></div>
      {/each}
    </div>
  </div>
  <div class="shell-panel">
    <span class="shell-label">Panel<br />200px</span>
    <div class="panel-items">
      {#each ['Dashboard', 'Users', 'Reports', 'Settings'] as item, i}
        <div class={['panel-item', { 'panel-item--active': i === 0 }]}>{item}</div>
      {/each}
    </div>
  </div>
  <div class="shell-main">
    <span class="shell-label">Main content</span>
    <div class="main-topbar"></div>
    <div class="content-block"></div>
    <div class="content-block content-block--short"></div>
    <div class="content-block"></div>
  </div>
</div>

<style>
  .shell-diagram {
    --shell-diagram-height: 22rem;
    display: flex;
    width: 100%;
    height: var(--shell-diagram-height);
    border-radius: var(--ca-radius-lg);
    overflow: hidden;
    box-shadow: inset 0 0 0 1px var(--ca-outline-subtle);
  }
  .shell-label {
    font-size: var(--ca-font-size-nano);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-text-hint);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    line-height: 1.3;
    text-align: center;
  }
  .shell-rail {
    --shell-rail-width: 52px;
    width: var(--shell-rail-width);
    flex-shrink: 0;
    box-shadow: inset -1px 0 0 var(--ca-outline-subtle);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--ca-space-3) 0;
    gap: var(--ca-space-4);
  }
  .rail-icons { display: flex; flex-direction: column; gap: var(--ca-space-2); align-items: center; }
  .rail-icon { --rail-icon-width: 32px; --rail-icon-height: 32px; width: var(--rail-icon-width); height: var(--rail-icon-height); border-radius: var(--ca-radius-md); background: var(--ca-action-hover); }
  .rail-icon--active {
    --rail-icon-active-box-shadow: 3px;
    background: color-mix(in oklch, var(--ca-brand-main) 20%, transparent);
    box-shadow: inset var(--rail-icon-active-box-shadow) 0 0 var(--ca-brand-main);
  }
  .shell-panel {
    --shell-panel-width: 200px;
    width: var(--shell-panel-width);
    flex-shrink: 0;
    box-shadow: inset -1px 0 0 var(--ca-outline-subtle);
    display: flex;
    flex-direction: column;
    padding: var(--ca-space-3) var(--ca-space-2);
    gap: var(--ca-space-3);
  }
  .panel-items { display: flex; flex-direction: column; gap: var(--ca-space-1); }
  .panel-item {
    padding: var(--ca-space-1-5) var(--ca-space-2-5);
    border-radius: var(--ca-radius-sm);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
  .panel-item--active {
    background: color-mix(in oklch, var(--ca-brand-main) 12%, transparent);
    color: var(--ca-brand-text);
    font-weight: var(--ca-font-weight-semibold);
  }
  .shell-main { flex: 1; display: flex; flex-direction: column; padding: var(--ca-space-3); gap: var(--ca-space-2); overflow: hidden; min-width: 0; }
  .main-topbar { --main-topbar-height: 40px; height: var(--main-topbar-height); border-radius: var(--ca-radius-md); background: var(--ca-action-hover); flex-shrink: 0; }
  .content-block { --content-block-height: 48px; height: var(--content-block-height); border-radius: var(--ca-radius-md); background: var(--ca-action-hover); }
  .content-block--short { --content-block-short-height: 32px; height: var(--content-block-short-height); width: 60%; }

  @media (max-width: 599.98px) {
    .shell-panel { --shell-panel-width: 7.5rem; }
  }
</style>
