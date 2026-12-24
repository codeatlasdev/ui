<script lang="ts">
	import {
		ApprovalCard,
		InlineCitation,
		MessageBubble,
		MessageComposer,
		MessageFeedback,
		PromptSuggestions,
		Reasoning,
		Sources,
		ToolTrace,
	} from '@codeatlasdev/ui';

	// What your backend streams. Here it is written out, so the example needs no model.
	const parts = [
		{ name: 'find_order', state: 'done' as const, durationMs: 640, output: { order: 4821, item: 'Canvas pannier' } },
		{ name: 'read_policy', state: 'done' as const, durationMs: 380 },
	];
	const names: Record<string, string> = { find_order: 'Find the order', read_policy: 'Read the returns policy' };
	const sources = [{ title: 'Returns policy, section 3: damaged on arrival' }];
	const answers: Record<string, string> = {
		'When does the money arrive?': 'Three to five working days, to the card Priya paid with.',
		'Write the reply to Priya': 'Hi Priya, sorry about the buckle. Your $89.00 is on its way back, and you can keep the bag.',
	};
	const suggestions = Object.keys(answers).map((prompt) => ({ label: prompt, prompt }));
	const FALLBACK = 'This example knows two answers. Pick one of the suggestions.';

	let refund = $state<'pending' | 'running' | 'approved' | 'denied'>('pending');
	let turns = $state<{ id: number; ask: string; reply: string }[]>([]);
	let streaming = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let log: HTMLElement;

	function approve() {
		refund = 'running';
		timer = setTimeout(() => (refund = 'approved'), 900);
	}

	/** The reply arrives a few words at a time, as it does from a model. */
	function ask(text: string) {
		const turn = { id: turns.length, ask: text, reply: '' };
		turns.push(turn);
		streaming = true;
		const words = (answers[text] ?? FALLBACK).split(' ');
		const next = () => {
			turns[turn.id].reply += `${words.shift()} `;
			log.scrollTop = log.scrollHeight;
			if (words.length) timer = setTimeout(next, 45);
			else streaming = false;
		};
		timer = setTimeout(next, 300);
	}

	function stop() {
		clearTimeout(timer);
		streaming = false;
	}

	$effect(() => () => clearTimeout(timer));
</script>

<div class="chat">
	<!-- A region that scrolls must be reachable by keyboard. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="log" bind:this={log} role="log" aria-label="Conversation with the assistant" tabindex="0">
		<MessageBubble direction="out">Priya's pannier arrived with a cracked buckle. Can we refund it?</MessageBubble>

		<div class="answer">
			<Reasoning durationMs={2400}>The order is 9 days old and the damage came with it, so the 30-day rule applies.</Reasoning>
			<ToolTrace {parts} label={(part) => names[part.name]} />
			<p>
				Yes. A bag damaged on arrival is refunded in full within 30 days, and the customer keeps it.
				<InlineCitation n={1} title={sources[0].title} />
			</p>
			<Sources {sources} />
			<ApprovalCard
				summary="Refund $89.00 to Priya Raman"
				risk="write"
				state={refund}
				autofocus={false}
				details={[
					{ label: 'Order', value: '4821, Canvas pannier' },
					{ label: 'To', value: 'Visa ending in 4417' },
				]}
				onapprove={approve}
				ondeny={() => (refund = 'denied')}
			/>
			{#if refund === 'approved' || refund === 'denied'}
				<p>{refund === 'approved' ? 'Done. Priya gets an email with the receipt.' : 'Nothing was refunded. Tell me what to do instead.'}</p>
				<MessageFeedback reasons={['Wrong amount', 'Wrong customer']} />
			{/if}
		</div>

		{#each turns as turn (turn.id)}
			<MessageBubble direction="out">{turn.ask}</MessageBubble>
			<p class="answer">{turn.reply}</p>
		{/each}
	</div>

	<PromptSuggestions items={suggestions} disabled={streaming} onpick={ask} />
	<MessageComposer placeholder="Ask the assistant" {streaming} onstop={stop} onsend={ask} />
</div>

<style>
	.chat {
		--chat-width: 42rem;
		--chat-height: 42rem;
		/* The size a chat is read at. */
		--ca-font-size-body2: var(--ca-font-size-body1);
		display: grid;
		gap: var(--ca-space-3);
		inline-size: 100%;
		max-inline-size: var(--chat-width);
		margin-inline: auto;
	}
	.log {
		display: grid;
		align-content: start;
		gap: var(--ca-space-4);
		max-block-size: var(--chat-height);
		padding: var(--ca-space-1);
		overflow-y: auto;
	}
	.answer {
		display: grid;
		justify-items: start;
		gap: var(--ca-space-3);
		min-inline-size: 0;
	}
	p {
		max-inline-size: var(--ca-measure);
		margin: 0;
	}
</style>
