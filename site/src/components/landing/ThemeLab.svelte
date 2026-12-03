<script lang="ts">
	// Theme chapter: pick any built-in preset or paste a hex; the preview below is a real set of
	// package components re-themed on its own wrapper. Brand presets are generated in the browser
	// with the package's own palette generator, the same function defineTheme() uses at build time.
	import { BUILTIN_PRESETS, Button, Chip, Card, Progress, SegmentedControl, SwatchGroup, Switch, colorScheme } from "@codeatlasdev/ui";
	import { generatePreset, hexToOklch, presetVars } from "@codeatlasdev/ui/utils/palette-generator";
	import { onMount } from "svelte";

	const BUILTIN = BUILTIN_PRESETS.map((p) => p.id);
	const STYLES = ["solid", "flat", "frosted", "glass"] as const;

	// Starts as the page is (solid, the page's scheme), so the section reads as part of it until someone plays.
	let preset = $state<string>("ocean");
	let style = $state<(typeof STYLES)[number]>("solid");
	let dark = $state(false);
	onMount(() => {
		dark = colorScheme.isDark;
	});
	let hex = $state("#e8590c");
	let custom = $state(false);
	let progress = $state(68);

	const validHex = $derived(/^#[0-9a-fA-F]{6}$/.test(hex));

	// Brand preset = the same tokens defineTheme() emits, scoped to this element only.
	const brandStyle = $derived.by(() => {
		if (!custom || !validHex) return undefined;
		const { h, c, l } = hexToOklch(hex);
		const tokens = presetVars(generatePreset(h, c, l))[dark ? "dark" : "light"];
		return Object.entries(tokens)
			.map(([k, v]) => `${k}:${v}`)
			.join(";");
	});

	// Same number of lines in every mode: the chapter's copy column is centered against this block,
	// so a line that appears on "brand" would move the whole section under the reader's scroll.
	const code = $derived(`// src/theme.ts
import type { ThemeOptions } from "@codeatlasdev/ui/astro";

export const theme: ThemeOptions = {
  defaultPreset: "${custom && validHex ? "brand" : preset}",
  defaultScheme: "${dark ? "dark" : "light"}",
  defaultStyle: "${style}",
  presets: ${custom && validHex ? `[{ id: "brand", color: "${hex.toLowerCase()}" }]` : "[]"},
};`);
</script>

<div class="lab">
	<div class="lab__controls">
		<SwatchGroup
			aria-label="Built-in presets"
			value={custom ? "" : preset}
			items={BUILTIN.map((p) => ({ value: p }))}
			onchange={(v) => {
				preset = v;
				custom = false;
			}}
		/>
		<label class="lab__hex">
			<span>Brand color</span>
			<input
				type="text"
				inputmode="text"
				spellcheck="false"
				maxlength="7"
				bind:value={hex}
				aria-invalid={!validHex}
				oninput={() => (custom = validHex)}
			/>
		</label>
		<SegmentedControl
			size="sm"
			aria-label="Surface style"
			value={style}
			items={STYLES.map((s) => ({ value: s, label: s }))}
			onchange={(v) => (style = v as (typeof STYLES)[number])}
		/>
		<Switch bind:checked={dark} label="Dark" />
	</div>

	<div class="lab__island" data-preset={custom ? undefined : preset} data-style={style}>
		<div class="lab__preview" data-theme-scope={dark ? "dark" : "light"} style={brandStyle}>
		<Card elevation={4} title="Storage">
			<p class="lab__copy">Plan usage resets in 9 days.</p>
			<Progress value={progress} label="Storage used" />
			<div class="lab__row">
				<Chip label="Team" variant="brand" size="sm" />
				<Chip label="Annual" size="sm" />
				<Button size="sm" onclick={() => (progress = (progress + 11) % 100)}>Add 11%</Button>
				<Button size="sm" variant="outlined">Manage</Button>
			</div>
		</Card>
		</div>
	</div>

	<pre class="lab__code"><code>{code}</code></pre>
</div>

<style>
	.lab {
		display: grid;
		gap: var(--ca-space-5);
		min-width: 0;
	}
	.lab__controls {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-4);
		align-items: center;
	}
	.lab__hex {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-2);
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.lab__hex input {
		--input-font-size: max(16px, var(--ca-font-size-body2));
		inline-size: 7.5rem;
		min-block-size: var(--ca-touch-target);
		padding: 0 var(--ca-space-3);
		border-radius: var(--ca-radius-md);
		border: 1px solid var(--ca-outline-default);
		background: var(--ca-surface-raised);
		color: var(--ca-text-primary);
		font-family: var(--ca-font-mono);
		font-size: var(--input-font-size);
	}
	.lab__hex input[aria-invalid="true"] {
		border-color: var(--ca-error-main, currentColor);
	}
	.lab__hex input:focus-visible {
		outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
		outline-offset: var(--ca-focus-ring-offset);
	}
	.lab__preview {
		padding: var(--ca-space-6);
		border-radius: var(--ca-radius-xl);
		background:
			radial-gradient(
				ellipse 80% 70% at 10% 0%,
				color-mix(in oklab, var(--ca-brand-main) 40%, transparent),
				transparent 65%
			),
			var(--ca-surface-base);
		color: var(--ca-text-primary);
		box-shadow: 0 0 0 1px var(--ca-outline-subtle);
	}
	.lab__island[data-style="solid"] .lab__preview,
	.lab__island[data-style="flat"] .lab__preview {
		background: var(--ca-surface-base);
	}
	.lab__copy {
		margin: 0 0 var(--ca-space-3);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-body2);
	}
	.lab__row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-2);
		align-items: center;
		margin-top: var(--ca-space-4);
	}
	.lab__code {
		margin: 0;
		padding: var(--ca-space-5);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-sunken);
		box-shadow: 0 0 0 1px var(--ca-outline-subtle);
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-body2);
		line-height: 1.7;
		overflow-x: auto;
		color: var(--ca-text-primary);
	}
</style>
