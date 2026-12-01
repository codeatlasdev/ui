// ─── Inline script that denies consent before any tag loads ──────────────────

export interface ConsentBootstrapOptions {
	/** Same as `createConsent`. @default "ca-consent" */
	storageKey?: string;
	/** Same as `createConsent`. @default 1 */
	version?: number;
	/** Milliseconds tags wait for the stored choice or the banner before using the default. @default 500 */
	waitForUpdate?: number;
}

/**
 * Script for the `<head>`, before Google Tag Manager or gtag.js: sets Consent Mode v2 to denied
 * (`gtag("consent", "default", ...)`) and, for a returning visitor, right after it the stored choice
 * (`"update"`), so tags never fire on a race between the default and the stored choice.
 * In Astro: `<script is:inline set:html={consentBootstrap()} />`.
 */
export function consentBootstrap(o: ConsentBootstrapOptions = {}): string {
	const key = JSON.stringify(o.storageKey ?? "ca-consent");
	return `(function(){var w=window;w.dataLayer=w.dataLayer||[];function g(){w.dataLayer.push(arguments)}
var d='denied',n=${Number(o.waitForUpdate ?? 500)};
g('consent','default',{analytics_storage:d,ad_storage:d,ad_user_data:d,ad_personalization:d,wait_for_update:n});
try{var s=JSON.parse(localStorage.getItem(${key})),c=s&&s.choices;
if(s&&s.version===${Number(o.version ?? 1)}&&c&&typeof c.analytics==='boolean'&&typeof c.marketing==='boolean'){
var a=c.analytics?'granted':d,m=c.marketing?'granted':d;
g('consent','update',{analytics_storage:a,ad_storage:m,ad_user_data:m,ad_personalization:m})}}catch(e){}})();`;
}
