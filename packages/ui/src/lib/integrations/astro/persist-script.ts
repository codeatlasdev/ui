import {
	OTHER_META,
	PAGE_DARK_ATTR,
	PAGE_LIGHT_ATTR,
	PAGE_META,
} from "../../theme/page-theme-color.js";

/**
 * `<ClientRouter />` (View Transitions) replaces `<head>` and the `<html>` attributes with the next
 * document's, which only holds the head scripts, not what they created. Before each swap, copy the
 * live theme (style tags, theme-color meta, `<html>` theme attributes) onto the incoming document so
 * the swap keeps them. An incoming page with its own theme-color meta keeps it, set for the live
 * scheme; otherwise it gets the live preset or sampled meta, never the previous page's own (#1838).
 * Registered once per page load.
 */
export const THEME_PERSIST_SCRIPT = /* js */ `(function(){
if(window.__caThemePersist)return;window.__caThemePersist=1;
document.addEventListener('astro:before-swap',function(e){
var n=e.newDocument,h=document.documentElement,r=n.documentElement;
['ca-theme','ca-runtime-tokens'].forEach(function(id){
  var c=document.getElementById(id),o=n.getElementById(id);
  if(o)o.remove();
  if(c)n.head.appendChild(c.cloneNode(true))});
var isl=h.hasAttribute('data-ca-island'),nextIsl=r.hasAttribute('data-ca-island');
var d=h.classList.contains('dark'),p=h.getAttribute('data-preset');
if(isl){var ad=h.getAttribute('data-ca-app-dark'),ap=h.getAttribute('data-ca-app-preset');
  if(ad!==null)d=ad==='1';if(ap!==null)p=ap}
n.querySelectorAll(${JSON.stringify(OTHER_META)}).forEach(function(x){x.remove()});
var pg=n.querySelector(${JSON.stringify(PAGE_META)}),m=isl?null:document.querySelector(${JSON.stringify(OTHER_META)}),R=window.__caTheme;
if(pg)pg.content=pg.getAttribute(d?${JSON.stringify(PAGE_DARK_ATTR)}:${JSON.stringify(PAGE_LIGHT_ATTR)});
else if(m)n.head.appendChild(m.cloneNode(true));
else if(R&&R.colors[p]){m=n.createElement('meta');m.name='theme-color';m.content=R.colors[p][d?1:0];n.head.appendChild(m)}
if(nextIsl){r.setAttribute('data-ca-app-dark',d?'1':'0');if(p!==null)r.setAttribute('data-ca-app-preset',p)}
else{r.classList.toggle('dark',d);if(p===null)r.removeAttribute('data-preset');else r.setAttribute('data-preset',p)}
r.classList.toggle('ca-init',h.classList.contains('ca-init'));
['data-style','data-ca-scheme','data-ca-style','data-ca-live','data-ca-perf','data-ca-perf-auto','data-ca-focus','data-ca-transparency'].forEach(function(a){
  var v=h.getAttribute(a);
  if(v===null)r.removeAttribute(a);else r.setAttribute(a,v)})
})})();`;
