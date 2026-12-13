<template>
	<p class="sr-only" role="status" aria-atomic="true">{{ spoken }}</p>
	<div v-show="message.trim().length > 0" :class="{ prompt: !type }">
		<p v-if="type === 'error'" id="lookup-error" role="alert" class="error">{{ message }}</p>
		<p v-else :class="type">{{ message }}</p>
	</div>
</template>

<script setup lang="ts">
	import { ref, watch } from 'vue'

	const props = defineProps<{ type: string, message: string, announcement: string }>()
	const spoken = ref('')
	// Orca can drop the final result if a fast import or key repeat queues two updates together.
	watch(() => props.announcement, (message, previous, onCleanup) => {
		spoken.value = ''
		const timer = window.setTimeout(() => { spoken.value = message }, 250)
		onCleanup(() => window.clearTimeout(timer))
	}, { immediate: true })
</script>

<style scoped>
	div
	{
		display: flex;
		align-items: center;
		position: absolute;
		left: 0;
		right: 0;
		z-index: 99;
		pointer-events: none;

		padding: 0 var(--space);
		height: max(110px, calc(min(100vw, 1000px) * 0.15));
	}

	div p
	{
		margin: 0 auto;
		width: fit-content;
		max-width: 330px;
		text-align: center;
		user-select: none;

		background: var(--dark);
		padding: 1ch 2ch;
		border: 1px solid rgba(173, 190, 208, 0.4);
		border-radius: 6px;
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.05),
			0 2px 4px rgba(0, 0, 0, 0.15);
	}

	p.info
	{
		border-color: var(--blue);
	}

	p.error
	{
		border-color: var(--red);
	}
	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		.prompt { display: none; }
		div { position: static; height: auto; margin-bottom: var(--space); }
		div p { max-width: none; line-height: 1.45; }
	}
</style>
