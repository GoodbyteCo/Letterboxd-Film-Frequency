<template>
	<div class="sync">
		<div v-if="active && saved" class="row">
			<div>
				<strong>Auto-updates on for @{{ saved.username }}</strong>
				<small role="status">
					<template v-if="busy">Checking for new watches…</template>
					<template v-else>Saved in this browser. Last checked {{ new Date(saved.checkedAt).toLocaleString() }}.</template>
				</small>
			</div>
			<button ref="checkButton" :aria-disabled="busy" type="button" @click="emit('check', saved.username)">
				{{ busy ? 'Checking…' : 'Check now' }}
			</button>
		</div>
		<form v-else ref="form" @submit.prevent="emit('check', username)">
			<div class="row">
				<label for="sync-user">Letterboxd username for updates</label>
				<input id="sync-user" v-model.trim="username" required type="text" placeholder="Letterboxd username"
					aria-describedby="sync-info" :aria-invalid="invalid || undefined" :aria-errormessage="invalid ? 'sync-error' : undefined"
					autocapitalize="none" spellcheck="false" :readonly="busy">
				<button :aria-disabled="busy">{{ busy ? 'Checking…' : saved ? 'Replace saved diary' : 'Save & auto-update' }}</button>
			</div>
			<small id="sync-info">Save counts and recent entry IDs in this browser. Only your username is sent to check for new watches.
				<span v-if="saved">This replaces @{{ saved.username }} on this device.</span>
			</small>
		</form>
		<p v-if="error"><span id="sync-error" role="alert">{{ error }}</span>
			<a href="https://letterboxd.com/data/export/" target="_blank" rel="noopener noreferrer">Get a new ZIP</a>
		</p>
	</div>
</template>

<script setup lang="ts">
	import { computed, nextTick, ref, watch } from 'vue'
	import type { SavedDiary } from '../utils/sync'
	import { usernameFromInput } from '../utils/username'

	const props = defineProps<{
		suggestion: string
		saved?: SavedDiary
		active: boolean
		busy: boolean
		error: string
	}>()
	const emit = defineEmits<{ (event: 'check', username: string): void }>()
	const username = ref(props.suggestion)
	const invalid = computed(() => props.error && !usernameFromInput(username.value))
	const form = ref<HTMLFormElement>()
	const checkButton = ref<HTMLButtonElement>()

	watch(() => props.active, active => {
		if (active && form.value?.contains(document.activeElement)) {
			nextTick(() => checkButton.value?.focus())
		}
	})
</script>

<style scoped>
	.sync { margin-top: 12px; }
	.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	strong, label { color: #e1e8ef; font-weight: 600; }
	input, button {
		font: inherit;
		color: inherit;
		background: #1e252e;
		border: 1px solid #465568;
		border-radius: 6px;
		padding: 10px 12px;
	}
	input { min-width: 0; flex: 1; }
	button { cursor: pointer; color: var(--accent-5); }
	button:hover, input:focus { border-color: var(--accent-5); }
	button[aria-disabled=true] { cursor: wait; opacity: 0.7; }
	small { display: block; margin-top: 4px; font-size: 0.83rem; }
	p { color: #ffa59c; margin-bottom: 0; }
	a { color: inherit; }
	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		.sync { margin-top: 0; }
		.row { flex-direction: column; align-items: stretch; gap: 8px; }
		small { margin-top: 8px; }
		input, button { font-size: 1rem; min-height: 46px; border-radius: 10px; box-sizing: border-box; }
		form button { color: var(--dark); background: var(--accent-5); font-weight: 600; }
		form label { color: var(--light); font-weight: 400; }
	}
</style>
