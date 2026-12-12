<template>
	<section class="import" :class="{ dragging }" aria-label="Import your Letterboxd diary">
		<div class="heading">
			<strong v-if="imported" role="status">{{ imported }}</strong>
			<strong v-else>Import your full diary</strong>
			<span>Your file stays in this browser.</span>
		</div>
		<div class="actions">
			<div v-if="!imported" class="step">
				<span class="number">1</span>
				<div>
					<a class="export" href="https://letterboxd.com/data/export/" target="_blank" rel="noopener noreferrer">
						Export from Letterboxd
						<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
							<path d="M2 10L10 2M2 2H10V10" fill="none" stroke="currentColor" stroke-width="1.5"/>
						</svg>
					</a>
					<small>Sign in if asked. No download? Try
						<a href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener noreferrer">Data settings</a>.
					</small>
				</div>
			</div>
			<label class="step drop">
				<input type="file" accept=".zip,.csv,application/zip,application/x-zip-compressed,text/csv" @change="choose">
				<span v-if="!imported" class="number">2</span>
				<span>
					<strong v-if="busy" role="status">Reading diary…</strong>
					<strong v-else-if="dragging">Drop your file here</strong>
					<strong v-else-if="imported">Choose another ZIP or diary.csv</strong>
					<strong v-else>Drop your ZIP here or <u>choose a file</u></strong>
					<small v-if="!imported">No need to unzip. You can also use diary.csv.</small>
				</span>
			</label>
			<button v-if="imported" type="button" @click="emit('clear')">{{ saved ? 'Forget saved diary' : 'Clear diary' }}</button>
		</div>
		<p v-if="error" role="alert">{{ error }}</p>
		<slot/>
	</section>
</template>

<script setup lang="ts">
	import { onMounted, onUnmounted, ref } from 'vue'

	defineProps<{ imported: string, busy: boolean, error: string, saved: boolean }>()
	const emit = defineEmits<{
		(event: 'file', value: File): void
		(event: 'clear'): void
	}>()
	const dragging = ref(false)

	function choose(event: Event) {
		const input = event.target as HTMLInputElement
		const file = input.files?.[0]
		input.value = ''
		if (file) emit('file', file)
	}

	// Accept files anywhere on the page without intercepting dragged links or text.
	function dragOver(event: DragEvent) {
		if (!event.dataTransfer?.types.includes('Files')) return
		event.preventDefault()
		dragging.value = true
	}

	function dragLeave(event: DragEvent) {
		if (!event.relatedTarget) dragging.value = false
	}

	function drop(event: DragEvent) {
		dragging.value = false
		const file = event.dataTransfer?.files[0]
		if (!file) return
		event.preventDefault()
		emit('file', file)
	}

	onMounted(() => {
		window.addEventListener('dragover', dragOver)
		window.addEventListener('dragleave', dragLeave)
		window.addEventListener('drop', drop)
	})
	onUnmounted(() => {
		window.removeEventListener('dragover', dragOver)
		window.removeEventListener('dragleave', dragLeave)
		window.removeEventListener('drop', drop)
	})
</script>

<style scoped>
	.import {
		margin: 0 var(--space) var(--space);
		font-size: 0.95rem;
		line-height: 1.45;
	}

	.heading, .actions, .step {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.heading {
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 2px 12px;
		margin-bottom: 10px;
	}

	.heading strong { color: #e1e8ef; }
	.heading span, small { display: block; font-size: 0.83rem; }
	.step {
		flex: 1;
		padding: 14px 16px;
		border: 1px solid #374451;
		border-radius: 8px;
		background-color: #1e252e;
	}

	.number {
		flex: none;
		width: 26px;
		line-height: 26px;
		text-align: center;
		border-radius: 50%;
		background: var(--accent-0);
	}

	a { color: inherit; }
	.export, .drop strong { color: var(--accent-5); font-weight: 600; }
	.export { text-decoration: none; }
	.export:hover { text-decoration: underline; }
	.drop { cursor: pointer; border: 1px dashed #64798e; }
	.drop:hover, .drop:focus-within, .dragging .drop {
		border-color: var(--accent-5);
		background-color: #1a322b;
	}

	input { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }
	button {
		color: inherit;
		font: inherit;
		border: none;
		background: none;
		cursor: pointer;
		text-decoration: underline;
		padding: 12px 0;
	}

	p { color: #ffa59c; margin-bottom: 0; }

	@media (max-width: 760px) {
		.actions { flex-direction: column; align-items: stretch; gap: 8px; }
		.step { padding: 12px; }
	}
</style>
