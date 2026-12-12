<template>
	<div v-show="message.trim().length > 0" :class="{ prompt: !type }" aria-live="polite" role="alert">
		<p :class="type">{{ message }}</p>
	</div>
</template>

<script setup lang="ts">
	// Cant move to own file see: https://github.com/vuejs/vue-next/issues/4294
	type StatusProps = { type: string; message: string; }
	const props = defineProps<StatusProps>()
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

	p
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
		p { max-width: none; line-height: 1.45; }
	}
</style>