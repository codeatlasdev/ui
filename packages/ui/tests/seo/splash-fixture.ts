/**
 * What `render(SplashScreen, { props: { ready: false } })` writes on the server, without the scoped hash class:
 * the browser test hydrates exactly this markup, and `SplashScreen.ssr.test.ts` pins that the server still writes it.
 */
export const SPLASH_SERVER_HTML =
	'<!--[--><!--[0--><div class="ca-splash " role="status" aria-label="Loading…"><div class="ca-splash__logo"><!--[-1--><!--]--></div></div><!--]--><!--]-->';
