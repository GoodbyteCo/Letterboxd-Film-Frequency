<template>
	<form @submit.prevent="input?.blur(); emit('lookup', name)">
		<fieldset :class="{ compact: local && !searchOpen }">
			<legend>Graph settings</legend>

			<div class="brand" :class="{ intro: !hasDiary }">
				<h1>
					<svg width="23" height="23" viewBox="0 0 23 23" aria-hidden="true">
						<rect v-for="(shade, i) in [1,3,0,2,5,2,0,2,4]" :key="i"
							:x="i % 3 * 8" :y="Math.floor(i / 3) * 8" width="6.5" height="6.5" rx="1.5"
							:fill="'var(--accent-' + shade + ')'"/>
					</svg>
					Film Frequency
				</h1>
				<p v-if="!hasDiary">See your year in films, day by day.</p>
			</div>
			<button v-if="local" class="search-toggle" type="button" aria-label="Look up a profile"
				:aria-expanded="searchOpen" aria-controls="username" @click="toggleSearch">
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
					<circle cx="8" cy="8" r="6"/><path d="M12.5 12.5L18 18"/>
				</svg>
			</button>

			<div class="username">
				<label for="username">Letterboxd username or link</label>
				<input type="text"
					id="username" ref="input" enterkeyhint="search" autocorrect="off"
					name="u"
					placeholder="holopollock"
					autocapitalize="none"
					spellcheck="false"
					v-model.trim="name"
					@input="!local && !($event.target as HTMLInputElement).value && emit('lookup', '')"
					required
				>
			</div>

			<div class="year" :class="{ empty: !hasDiary }">
				<label for="year">Year</label>
				<select id="year" :value="year" @change="emit('update:year', +($event.target as HTMLSelectElement).value)">
					<option v-for="n in currentYear - lowestYear + 1" :key="n" :value="currentYear - n + 1">
						{{ currentYear - n + 1 }}
					</option>
				</select>
			</div>
			<button type="submit">Show graph</button>
		</fieldset>
	</form>
</template>

<script setup lang="ts">
	import { nextTick, ref, watch } from 'vue'
	import { useUserStore } from '../store/user'

	defineProps<{ year: number, lowestYear: number, local: boolean, hasDiary: boolean }>()
	const emit = defineEmits<{
		(event: 'update:year', value: number): void
		(event: 'lookup', value: string): void
	}>()
	const searchOpen = ref(false)
	const input = ref<HTMLInputElement>()
	function toggleSearch() {
		searchOpen.value = !searchOpen.value
		if (searchOpen.value) {
			nextTick(() => input.value?.focus())
		}
	}
	const currentYear = new Date().getFullYear()
	const user = useUserStore()
	const name = ref(user.username)
	watch(() => user.username, value => { name.value = value })
</script>

<style scoped>
	form
	{
		margin: 0 var(--space) var(--space);
	}

	fieldset
	{
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: end;
		gap: 18px 10px;
		min-width: 0;

		border: none;
		padding: 0;
		margin: 0;
	}

	.brand { grid-column: 1 / -1; }
	h1 {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 11px;
		color: #f1f5fa;
		font-size: 1.625rem;
		font-weight: 650;
		letter-spacing: -0.035em;
	}
	h1 svg { flex: none; width: 28px; height: 28px; }

	label
	{
		display: block;
		margin: 10px;
		opacity: 0.8;

		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		user-select: none;
	}

	input, select, button
	{
		display: block;
		width: 100%;
		max-width: none;
		box-sizing: border-box;
		-webkit-appearance: none;

		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		font-size: 1.5rem;
		color: var(--light);

		padding: 0.5ch 1.2ch;
		border: 1px solid var(--accent-0);
		border-radius: 6px;
		background-color: hsla(0, 0%, 100%, 0.02);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.05),
			0 2px 4px rgba(0, 0, 0, 0.15);

		transition: all 0.15s cubic-bezier(0,.5,0,1);
	}

	button[type="submit"] {
		align-self: flex-end;
		width: auto;
		white-space: nowrap;
		background: var(--accent-5);
		color: var(--dark);
		cursor: pointer;
	}

	input::placeholder
	{
		color: var(--light);
		opacity: 0.4;
	}

	select
	{
		background-image: url('data:image/svg+xml; utf8, <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9.4"><path d="M0 1.4L1.4 0 8 6.6 14.6 0 16 1.4l-8 8z" fill="%23adbed0"/></svg>');
		background-position: right 1ch top 53%;
		background-size: 1ch;
		background-repeat: no-repeat;
		padding-right: 2.4ch;
		user-select: none;
	}

	input:hover, select:hover, input:focus, select:focus
	{
		box-shadow:
			0 2.5px 2.9px rgba(0, 0, 0, 0.25),
			0 4.1px 8.8px rgba(0, 0, 0, 0.543),
			0 10px 15px rgba(0, 0, 0, 0.66);
		background-color: hsla(0, 0%, 100%, 0.06);
		border-color: var(--accent-5);
		outline: none;
	}

	legend
	{
		opacity: 0;
		width: 0px;
		height: 0px;
		user-select: none;
	}

	.brand p, .search-toggle { display: none; }
	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		fieldset { gap: 14px 8px; }
		.brand { grid-area: 1 / 1; align-self: center; }
		.brand.intro { grid-column: 1 / -1; }
		.brand p { display: block; font-size: 0.95rem; margin: 8px 0 6px; }
		h1 {
			gap: 9px;
			font-size: clamp(1rem, 5.3vw, 1.35rem);
		}
		h1 svg { width: 23px; height: 23px; }
		.search-toggle {
			grid-column: 2;
			grid-row: 1;
			display: grid;
			place-items: center;
			width: 44px;
			padding: 0;
			background: transparent;
			border: none;
			box-shadow: none;
		}
		.search-toggle[aria-expanded=true] { color: var(--accent-5); }
		.year { grid-column: 3; grid-row: 1; }
		.year.empty, .compact .username, .compact button[type=submit] { display: none; }
		.year label { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); margin: 0; }
		.username { grid-column: 1 / 3; grid-row: 2; }
		label {
			margin: 0 0 7px;
			opacity: 1;
			font-size: 0.875rem;
			text-transform: none;
			letter-spacing: 0;
		}
		input, select, button {
			min-height: 46px;
			font-size: 1rem;
			padding: 0 12px;
			border-radius: 10px;
			border-color: #41505f;
		}
		select {
			min-height: 44px;
			padding-right: 28px;
			background-position: right 10px center;
			background-size: 11px;
			font-weight: 600;
		}
		input::placeholder { opacity: 0.65; }
		button[type=submit] {
			grid-column: 3;
			grid-row: 2;
			font-weight: 600;
		}
	}
	@media (max-width: 389px) {
		fieldset:has(.search-toggle[aria-expanded=true]) h1 svg { display: none; }
	}
	@media (max-width: 359px) {
		h1 { gap: 6px; }
		h1 svg { width: 18px; }
		.username label { font-size: 0.8rem; }
		fieldset { column-gap: 5px; }
		button[type=submit] { padding: 0 9px; }
	}
</style>
