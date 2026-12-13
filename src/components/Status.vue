<template>
	<p class="sr-only" role="status" aria-atomic="true">{{ announcement }}</p>
	<div v-show="message.trim().length > 0" class="overlay" :class="{ prompt: !type }">
		<p v-if="type === 'error'" id="lookup-error" role="alert" class="error">{{ message }}</p>
		<p v-else :class="type">{{ message }}</p>
	</div>
</template>

<script setup lang="ts">
	defineProps<{ type: string, message: string, announcement: string }>()
</script>

<style scoped>
	.overlay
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

	.overlay p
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
		.overlay { position: static; height: auto; margin-bottom: var(--space); }
		.overlay p { max-width: none; line-height: 1.45; }
	}
</style>
