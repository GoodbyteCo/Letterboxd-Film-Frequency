<template>
	<controls
		:key="imported"
		:year="year"
		@update:year="selectYear"
		@lookup="updateGraph"
		:lowest-year="lowestYear"
	/>
	<p v-if="rss || partial" class="notice" role="status">
		<span v-if="rss">Only recent watches from Letterboxd’s RSS feed are available.</span>
		<span v-else-if="coverage">Loaded {{ coverage }} diary entries from Letterboxd.</span>
		<span v-else>Only part of this diary was available.</span>
	</p>
	<diary-import
		:imported="imported"
		:busy="!!pendingFile"
		:error="importError"
		@file="importFile"
		@clear="updateGraph('')"
	/>
	<div class="calendar">
		<status :message="statusMessage" :type="statusType"/>
		<graph :year="year" :films="statusMessage ? {} : films" :partial="partial"/>
	</div>
	<goodbyte-footer/>
</template>

<script setup lang="ts">
	import { ref, shallowRef } from 'vue'
	import DiaryImport from './components/DiaryImport.vue'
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
	const imported = ref('')
	const pendingFile = shallowRef<File>()
	const importError = ref('')
	const films = ref<Record<string, Record<string, number>>>({})
	const prompt = 'Enter a username or drop your ZIP here.'
	const statusMessage = ref(prompt)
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
			statusMessage.value = 'Letterboxd didn’t return this year. Import your Letterboxd ZIP to see it.'
			statusType.value = 'error'
		}
	}

	function resetGraph(username: string) {
		activeLookup?.abort()
		pendingFile.value = undefined
		importError.value = ''
		user.username = usernameFromInput(username)
		films.value = {}
		partial.value = false
		rss.value = false
		coverage.value = ''
		diaryYears.clear()
		partialYears.clear()
		imported.value = ''
		lowestYear.value = 2011
		year.value = new Date().getFullYear()
		window.history.replaceState(null, '', user.username ? '?u=' + encodeURIComponent(user.username) : '/')
	}

	function showGraph(data: Record<string, Record<string, number>>) {
		films.value = data
		const years = Object.keys(data).map(Number)
		const currentYear = new Date().getFullYear()
		lowestYear.value = Math.min(currentYear, ...years, ...diaryYears)
		year.value = Math.min(currentYear, Math.max(...years))
		statusMessage.value = ''
		statusType.value = ''
	}

	async function importFile(file: File) {
		// Keep the current graph until a valid diary is ready to replace it.
		pendingFile.value = file
		importError.value = ''
		let diary: typeof import('./utils/diary') | undefined
		try {
			diary = await import('./utils/diary')
			if (pendingFile.value !== file) return
			const data = await diary.readExport(file)
			if (pendingFile.value !== file) return
			resetGraph('')
			showGraph(data)
			const count = Object.values(data).reduce((total, days) =>
				total + Object.values(days).reduce((sum, n) => sum + n, 0), 0)
			imported.value = count.toLocaleString() + (count === 1 ? ' watch' : ' watches') + ' imported'
		} catch (error) {
			if (pendingFile.value !== file) return
			pendingFile.value = undefined
			importError.value = diary && error instanceof diary.ImportError
				? error.message
				: 'Couldn’t read your file. Try the Letterboxd ZIP or diary.csv.'
		}
	}

	async function updateGraph(username: string) {
		resetGraph(username)
		if (!user.username) {
			statusMessage.value = username.trim() ? 'Enter a valid Letterboxd username or profile link.' : prompt
			statusType.value = username.trim() ? 'error' : ''
			return
		}

		statusMessage.value = 'Loading...'
		statusType.value = 'info'
		activeLookup = new AbortController()
		const { signal } = activeLookup
		try {
			const res = await fetch('/api?user=' + encodeURIComponent(user.username), { signal })
			const json = await res.json()
			if (signal.aborted) return
			if (!res.ok) throw new Error(json.error)
			partial.value = !!json.partial
			rss.value = json.source === 'rss'
			if (json.partial) {
				if (json.total > json.loaded) coverage.value = json.loaded + ' of ' + json.total
				for (const key of Object.keys(json.data)) partialYears.add(Number(key))
				for (const choice of json.years ?? []) diaryYears.add(choice)
			}
			showGraph(json.data)
		} catch (error) {
			if (signal.aborted) return
			statusMessage.value = error instanceof Error ? error.message : 'Diary lookup failed'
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

	.calendar { position: relative; }
	.notice { margin: 0 var(--space) 20px; line-height: 1.6; font-size: 0.9rem; }

	#app
	{
		max-width: 1000px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
		min-height: 100vh;
		padding-top: calc(2 * var(--space));
	}

	@media (max-width: 600px) {
		:root { --space: 18px; }
		#app { padding-top: var(--space); }
	}
</style>
