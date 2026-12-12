<template>
	<controls
		:year="year"
		@update:year="selectYear"
		@lookup="updateGraph"
		:lowest-year="lowestYear"
	/>
	<div class="notice">
		<span v-if="rss">Only recent watches from Letterboxd’s RSS feed are available. </span>
		<span v-else-if="partial && coverage">Loaded {{ coverage }} diary entries from Letterboxd. </span>
		<span v-else-if="partial">Only part of this diary was available. </span>
		<span v-if="imported">Showing your local diary. </span>
		<label>
			<input type="file" accept=".csv,text/csv" @change="importFile">
			Import diary.csv
		</label>
		from your <a href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener noreferrer">Letterboxd export</a>
		for full history. Your file stays in this browser.
	</div>
	<status :message="statusMessage" :type="statusType"/>
	<graph :year="year" :films="statusMessage ? {} : films" :partial="partial"/>
	<goodbyte-footer/>
</template>

<script setup lang="ts">
	import { ref } from 'vue'
	import Controls from './components/Controls.vue'
	import Status from './components/Status.vue'
	import Graph from './components/Graph.vue'
	import GoodbyteFooter from './components/Footer.vue'
	import { useUserStore } from './store/user'
	import { usernameFromInput } from './utils/username'

	// Data
	const user = useUserStore()
	const year = ref(new Date().getFullYear())
	const lowestYear = ref(2011) // default to Letterboxd create date
	const partial = ref(false)
	const rss = ref(false)
	const coverage = ref('')
	const diaryYears = new Set<number>()
	const partialYears = new Set<number>()
	const imported = ref(false)
	const films = ref<Record<string, Record<string, number>>>({})
	const statusMessage = ref('Enter a Letterboxd username or profile link.')
	const statusType = ref('') // 'error', 'info', or empty

	let activeLookup: AbortController | undefined
	async function selectYear(selected: number) {
		if (!Object.keys(films.value).length) {
			year.value = selected
			return
		}
		activeLookup?.abort()
		year.value = selected
		statusMessage.value = ''
		partial.value = partialYears.has(selected)
		if (films.value[selected] || !diaryYears.has(selected)) return

		// A partial diary still lists the years that can be requested individually.
		activeLookup = new AbortController()
		const { signal } = activeLookup
		statusMessage.value = 'Loading ' + selected + '…'
		statusType.value = 'info'
		try {
			const query = new URLSearchParams({ user: user.username, year: String(selected) })
			const response = await fetch('/api?' + query, { signal })
			const result = await response.json()
			if (signal.aborted) return
			if (!response.ok || !result.data?.[selected]) throw new Error()
			if (result.partial) partialYears.add(selected)
			partial.value = !!result.partial
			films.value[selected] = result.data[selected]
			statusMessage.value = ''
		} catch {
			if (signal.aborted) return
			statusMessage.value = 'Letterboxd didn’t return this year. Import diary.csv to see it.'
			statusType.value = 'error'
		}
	}

	function importFile(event: Event) {
		const input = event.target as HTMLInputElement
		const file = input.files?.[0]
		input.value = ''
		if (file) updateGraph('', file)
	}

	const updateGraph = async (username: string, file?: File) => {
		activeLookup?.abort()
		user.username = usernameFromInput(username)
		films.value = {}
		partial.value = false
		rss.value = false
		coverage.value = ''
		diaryYears.clear()
		partialYears.clear()
		imported.value = false
		lowestYear.value = 2011
		year.value = new Date().getFullYear()
		const encoded = encodeURIComponent(user.username)
		window.history.replaceState(null, '', encoded ? '?u=' + encoded : '/')
		if (!encoded && !file) {
			statusMessage.value = 'Enter a Letterboxd username or profile link.'
			statusType.value = username.trim() ? 'error' : ''
			return
		}

		statusMessage.value = 'Loading...'
		statusType.value = 'info'
		activeLookup = new AbortController()
		const { signal } = activeLookup
		try {
			if (file) {
				const { parseDiary } = await import('./utils/diary')
				const csv = await file.text()
				if (signal.aborted) return
				films.value = parseDiary(csv)
				imported.value = true
			} else {
				const res = await fetch('/api?user=' + encoded, { signal })
				const json = await res.json()
				if (signal.aborted) return
				if (!res.ok) throw new Error(json.error)
				films.value = json.data
				partial.value = !!json.partial
				rss.value = json.source === 'rss'
				if (json.partial) {
					if (json.total > json.loaded) coverage.value = json.loaded + ' of ' + json.total
					for (const key of Object.keys(json.data)) partialYears.add(Number(key))
					for (const choice of json.years ?? []) diaryYears.add(choice)
				}
			}
			const years = Object.keys(films.value).map(Number)
			const currentYear = new Date().getFullYear()
			lowestYear.value = Math.min(currentYear, ...years, ...diaryYears)
			year.value = Math.min(currentYear, Math.max(...years))
			statusMessage.value = ''
			statusType.value = ''
		} catch (error) {
			if (signal.aborted) return
			statusMessage.value = file ? 'Select diary.csv from your unzipped Letterboxd export.'
				: error instanceof Error ? error.message : 'Diary lookup failed'
			statusType.value = 'error'
		}
	}

	const initialUser = new URLSearchParams(window.location.search).get('u')
	if (initialUser) updateGraph(initialUser)
</script>

<style>
	:root
	{
		--dark: #191e25;
		--light: #adbed0;

		--accent-0: #2b343d;
		--accent-1: #34664c;
		--accent-2: #27844e;
		--accent-3: #1aa350;
		--accent-4: #0dc152;
		--accent-5: #01e054;

		--blue: #00a7ff;
		--red: #c14141;

		--space: 30px;
	}

	.tippy-box[data-theme~='standard-dark']
	{
		background-color: #1d2229;
		border: 1px solid rgba(173, 190, 208, 0.4);
		color: var(--light);
		padding: 5px 10px;
		border-radius: 6px;
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.05),
			0 2px 4px rgba(0, 0, 0, 0.15);
	}

	.tippy-box[data-theme~='standard-dark'] b
	{
		color: var(--light);
		font-weight: normal;
	}

	body
	{
		margin: 0;
		background: var(--dark);
		color: var(--light);

		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	::selection
	{
		background: var(--accent-5);
		color: var(--dark);
		text-shadow: none;
	}

	.notice { margin: 0 var(--space) 20px; line-height: 1.6; font-size: 0.9rem; }
	.notice label, .notice a { color: var(--accent-5); text-decoration: underline; cursor: pointer; }
	.notice label:focus-within { outline: 2px solid; }
	.notice input { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }

	#app
	{
		max-width: 1000px;
		margin: calc(2 * var(--space)) auto;
	}
</style>