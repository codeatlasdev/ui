<script lang="ts">
	import FeedList from "./FeedList.svelte";

	interface Post {
		id: number;
		text: string;
	}
	let {
		start = 30,
		buffer = true,
		total,
		hasMore = false,
		onloadmore,
		height = "20rem",
	}: {
		start?: number;
		buffer?: boolean;
		total?: number;
		hasMore?: boolean;
		onloadmore?: () => void;
		height?: string;
	} = $props();

	// Newest first, like a social feed: ids count down toward 1.
	let items = $state<Post[]>([]);
	let loadingMore = $state(false);
	let next = 0;
	const make = (id: number): Post => ({ id, text: `Post ${id}` });
	$effect.pre(() => {
		if (next === 0) {
			next = start;
			items = Array.from({ length: start }, (_, i) => make(start - i));
		}
	});

	$effect(() => {
		(globalThis as { __feed?: unknown }).__feed = {
			push: (n = 1) => {
				items = [...Array.from({ length: n }, (_, i) => make(next + n - i)), ...items];
				next += n;
			},
			ids: () => items.map((i) => i.id),
			setLoading: (v: boolean) => (loadingMore = v),
		};
	});
</script>

<FeedList {items} {buffer} {total} {hasMore} {loadingMore} {onloadmore} {height} label="Team feed" getKey={(p) => p.id}>
	{#snippet item(post)}<span class="post">{post.text}</span>{/snippet}
</FeedList>
