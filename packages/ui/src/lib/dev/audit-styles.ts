/**
 * The overlay's stylesheet, inside its shadow root (so none of it reaches the app). Fixed colours: the overlay
 * keeps one dark look on every theme, and its contrast is measured in `audit-client.svelte.test.ts`.
 *
 * It clears the bars on the bottom edge (`--ca-float-bottom`, written by the bar registry) and the safe area.
 * Below 640px the pill is a 44px badge (the count in a coloured mark, the phrase kept as its name) and the panel a
 * sheet the width of the screen. The aside lets taps through everywhere but on its own controls.
 */
export const AUDIT_CSS = `
:host{all:initial}
*{box-sizing:border-box;font:13px/1.4 ui-sans-serif,system-ui,sans-serif}
aside{--bg:#1b1b1f;--ok:#7ee2a8;--r:calc(env(safe-area-inset-right,0px) + 12px);--l:calc(env(safe-area-inset-left,0px) + 12px);position:fixed;right:var(--r);bottom:calc(var(--ca-float-bottom,env(safe-area-inset-bottom,0px)) + 12px);z-index:2147483000;display:flex;flex-direction:column-reverse;align-items:flex-end;gap:8px;max-width:calc(100vw - 24px);color:#f4f4f5;pointer-events:none}
aside>*{pointer-events:auto}
aside[data-side]{right:auto;left:var(--l);align-items:flex-start}
button{cursor:pointer;color:inherit;background:#2e2e35;border:1px solid #8b8b96;border-radius:8px;padding:6px 10px;min-height:32px}
button:hover{background:#3b3b44}
button:focus-visible{outline:2px solid #8ab4ff;outline-offset:2px}
.pill{--c:#8b8b96;display:inline-flex;align-items:center;gap:8px;background:var(--bg);border-color:var(--c);border-radius:99px;padding:5px 14px 5px 6px;font-weight:600;box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 20%,transparent),0 4px 14px #0008}
[data-state=ok]{--c:var(--ok)}
[data-state=warn],[data-s=warn]{--c:#ffd166}
[data-state=error],[data-s=error]{--c:#ff8a8a}
.mark{display:grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:99px;background:var(--c);color:#111;font-size:11px;font-weight:800}
.mark::after{content:attr(data-count)}
[data-state=ok] .mark::after{content:"\\2713"}
[data-busy] .mark{background:none;border:2px solid var(--c);border-top-color:transparent}
[data-busy] .mark::after,[data-state=idle] .mark::after{content:none}
.panel{width:min(480px,100%);max-height:min(70vh,560px);overflow:auto;overscroll-behavior:contain;background:var(--bg);border:1px solid #8b8b96;border-radius:12px;padding:12px;box-shadow:0 8px 24px #0008}
@media (prefers-reduced-motion:no-preference){.panel,.seal{animation:ca-x-audit-in .2s ease-out}[data-busy] .mark{animation:ca-x-audit-spin .8s linear infinite}}
@keyframes ca-x-audit-in{from{opacity:0;translate:0 6px}}
@keyframes ca-x-audit-spin{to{rotate:1turn}}
@media (max-width:640px){
aside,aside[data-side]{left:var(--l);right:var(--r);max-width:none}
.pill{width:var(--ca-touch-target,44px);height:var(--ca-touch-target,44px);padding:0;justify-content:center}
.label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mark{min-width:28px;height:28px}
.panel{width:100%;max-height:60vh;border-radius:16px}
}
header{display:flex;justify-content:space-between;gap:12px}
h2{margin:0;font-size:15px;font-weight:700}
.meta,.status{margin:2px 0 0;color:#b9b9c3;font-size:12px;word-break:break-all;min-height:1.4em}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}
.empty{display:flex;align-items:center;gap:14px;margin:14px 0 2px;padding:14px;border-radius:12px;background:#7ee2a81a;border:1px solid #7ee2a866}
.seal{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:99px;background:var(--ok);color:#0f2a1b;font-size:22px;font-weight:800;box-shadow:0 0 0 6px #7ee2a840}
.empty strong{display:block;font-size:15px}
ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}
li{border:1px solid #55555f;border-radius:8px;padding:8px}
li:hover,li:focus-within{border-color:#8ab4ff}
.row{width:100%;text-align:left;background:none;border:0;padding:0;min-height:24px;display:block}
.sev{font-weight:700;text-transform:uppercase;font-size:11px;margin-right:6px;color:var(--c)}
code{font-family:ui-monospace,monospace;font-size:12px;color:#c4d4ff;word-break:break-all}
dl{margin:6px 0 0;display:grid;grid-template-columns:auto 1fr;gap:2px 8px;color:#d4d4da}
dt{color:#b9b9c3}
dd{margin:0}
.outline{position:fixed;z-index:2147482999;pointer-events:none;outline:2px solid #ff3b6b;outline-offset:2px;box-shadow:0 0 0 4px #fffd}
[hidden]{display:none}
`;
