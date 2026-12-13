<template>
	<section class="import" :class="{ dragging, loaded: imported }" aria-label="Import your Letterboxd diary">
		<div class="heading">
			<h2>{{ imported || 'Import your full diary' }}</h2>
			<span>Your file stays in this browser.</span>
		</div>
		<p v-if="!imported" class="phone intro">Download your export from Letterboxd, then select it here without unzipping.</p>
		<div class="actions">
			<div v-if="!imported" class="step">
				<span class="number" aria-hidden="true">1</span>
				<div>
					<a class="export" href="https://letterboxd.com/data/export/" target="_blank" rel="noopener noreferrer">
						Export from Letterboxd
						<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
							<path d="M2 10L10 2M2 2H10V10" fill="none" stroke="currentColor" stroke-width="1.5"/>
						</svg>
					</a>
					<small class="desktop">Sign in if asked. No download? Try
						<a href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener noreferrer">Data settings</a>.
					</small>
				</div>
			</div>
			<label class="step drop">
				<input type="file" accept=".zip,.csv,application/zip,application/x-zip-compressed,text/csv" @change="choose"
					:aria-label="imported ? 'Choose another file, Letterboxd ZIP or diary.csv' : 'Choose a file, Letterboxd ZIP or diary.csv'"
					:aria-invalid="!!error || undefined" :aria-describedby="error ? 'import-error' : undefined">
				<span v-if="!imported" class="number" aria-hidden="true">2</span>
				<span>
					<strong v-if="busy">Reading diary…</strong>
					<strong v-else-if="dragging">Drop your file here</strong>
					<strong v-else-if="imported">Choose another file</strong>
					<strong v-else>
						<span class="desktop">Drop your ZIP here or <u>choose a file</u></span>
						<span class="phone">Choose a file</span>
					</strong>
					<small v-if="!imported" class="desktop">No need to unzip. You can also use diary.csv.</small>
				</span>
			</label>
			<button v-if="imported" type="button" @click="emit('clear')">{{ saved ? 'Forget saved diary' : 'Clear diary' }}</button>
		</div>
		<p v-if="error" id="import-error" role="alert">{{ error }}</p>
		<div v-if="!imported" class="phone guidance">
			<p>{{ fileHint }} You can also choose diary.csv.</p>
			<a href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener noreferrer">No download? Open Data settings</a>
			<small>
				<svg viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
					<rect x="3.5" y="7.5" width="11" height="8.5" rx="2"/>
					<path d="M6 7.5V5a3 3 0 0 1 6 0v2.5M9 10.5v2.5"/>
				</svg>
				Your file stays in this browser.
			</small>
		</div>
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
	const fileHint = /iPhone|iPad|iPod/.test(navigator.userAgent)
		? 'In Files, tap Browse, then Downloads.'
		: /Android/.test(navigator.userAgent)
			? 'Select the ZIP from Downloads.'
			: 'Look for the ZIP in Downloads.'

	function choose(event: Event) {
		const input = event.target as HTMLInputElement
		const file = input.files?.[0]
		input.value = ''
		if (file) {
			emit('file', file)
		}
	}

	// Accept files anywhere on the page without intercepting dragged links or text.
	function dragOver(event: DragEvent) {
		if (!event.dataTransfer?.types.includes('Files')) {
			return
		}
		event.preventDefault()
		dragging.value = true
	}

	function dragLeave(event: DragEvent) {
		if (!event.relatedTarget) {
			dragging.value = false
		}
	}

	function drop(event: DragEvent) {
		dragging.value = false
		const file = event.dataTransfer?.files[0]
		if (!file) {
			return
		}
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

	h2 { color: #e1e8ef; margin: 0; font-size: inherit; }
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
	.drop:focus-within { outline: 3px solid #78d6ff; outline-offset: 3px; }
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

	[role=alert] { color: #ffa59c; margin-bottom: 0; }
	.phone { display: none; }

	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		.import { padding-top: 20px; border-top: 1px solid #34414c; }
		.phone { display: block; }
		.desktop, .heading span { display: none; }
		.heading { margin-bottom: 6px; }
		h2 { font-size: 1.06rem; }
		.intro { margin: 0 0 16px; line-height: 1.5; }
		.actions { flex-direction: column; align-items: stretch; gap: 10px; }
		.step {
			flex: auto;
			box-sizing: border-box;
			min-height: 56px;
			padding: 12px 14px;
			border-radius: 11px;
			border: 1px solid #41505f;
			gap: 12px;
			position: relative;
		}
		.step:focus-within { outline: 2px solid var(--accent-5); outline-offset: 2px; }
		.number { color: #c7d6e6; font-size: 0.85rem; font-weight: 600; }
		.export { color: #eef4fa; }
		.export::after { content: ""; position: absolute; inset: 0; }
		.export svg { margin-left: 3px; }
		.drop {
			background: #163327;
			border-color: #308952;
		}
		.drop .number { background-color: var(--accent-5); color: var(--dark); }
		.guidance { margin-top: 12px; font-size: 0.875rem; }
		.guidance p { margin: 0; }
		.guidance a { display: inline-flex; align-items: center; min-height: 44px; text-underline-offset: 3px; }
		.guidance small { display: flex; align-items: center; margin-top: 10px; gap: 6px; }
		.loaded { display: flex; flex-direction: column; reading-flow: flex-visual; }
		.loaded .actions { order: 1; margin-top: 12px; flex-direction: row; gap: 16px; align-items: center; }
		.loaded .step, button {
			text-align: center;
			justify-content: center;
			min-height: 44px;
			font-size: 0.875rem;
			padding: 6px;
			flex: 1;
		}
		.loaded .drop { background: #1e252e; border-color: #41505f; }
		.loaded .drop strong { color: #d2deea; font-weight: 500; }
	}
</style>
