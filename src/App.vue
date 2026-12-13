<template>
	<controls
		:key="importNumber"
		:year="year"
		:local="localDiary"
		:invalid="invalidUsername"
		:has-diary="Object.keys(films).length > 0"
		@update:year="selectYear"
		@lookup="updateGraph"
		:lowest-year="lowestYear"
	/>
	<p v-if="notice" class="notice">{{ notice }}</p>
	<button v-if="saved && !viewingSaved" type="button" class="restore" @click="openSaved(true)">
		Open saved diary for @{{ saved.username }}
	</button>
	<!-- Match the reading and tab order to the visual layout in every browser. -->
	<template v-for="panel in small ? ['calendar', 'import'] : ['import', 'calendar']" :key="panel">
		<diary-import v-if="panel === 'import'"
			:imported="imported"
			:busy="!!pendingFile"
			:error="importError"
			@file="importFile"
			:saved="viewingSaved"
			@clear="clearDiary"
		>
			<diary-sync v-if="imported"
				:key="importNumber"
				:suggestion="suggestion"
				:saved="saved"
				:active="viewingSaved"
				:busy="checking"
				:error="syncError"
				@check="refreshDiary"
			/>
		</diary-import>
		<div v-else class="calendar">
			<status :message="statusMessage" :type="statusType" :announcement="spoken"/>
			<graph :small="small" :year="year" :films="statusMessage ? {} : films" :partial="partial" :summary="summary"/>
		</div>
	</template>
	<goodbyte-footer/>
</template>

<script setup lang="ts">
	import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
	import { filmCount } from './utils/calendar'
	import DiarySync from './components/DiarySync.vue'
	import { useSavedDiary } from './utils/savedDiary'
	import { exportUsername } from './utils/sync'
	import DiaryImport from './components/DiaryImport.vue'
	import Controls from './components/Controls.vue'
	import Status from './components/Status.vue'
	import Graph from './components/Graph.vue'
	import GoodbyteFooter from './components/Footer.vue'
	import { useUserStore } from './store/user'
	import { usernameFromInput } from './utils/username'

	const media = window.matchMedia('(max-width: 799px), (max-width: 960px) and (max-height: 540px)')
	const small = ref(media.matches)
	const resize = () => { small.value = media.matches }
	media.addEventListener('change', resize)
	onUnmounted(() => media.removeEventListener('change', resize))

	// Data
	const user = useUserStore()
	const year = ref(new Date().getFullYear())
	const lowestYear = ref(2011) // default to Letterboxd create date
	const partial = ref(false)
	const rss = ref(false)
	const coverage = ref('')
	const diaryYears = new Set<number>()
	const partialYears = new Set<number>()
	const { saved, viewingSaved, checking, syncError, loadSaved, leaveDiary, checkFeed, forgetDiary } = useSavedDiary()
	const importNumber = ref(0)
	const suggestion = ref('')
	const localDiary = ref(false)
	const imported = computed(() => {
		if (!localDiary.value) {
			return ''
		}
		const count = Object.values(films.value).reduce((total, days) =>
			total + Object.values(days).reduce((sum, n) => sum + n, 0), 0)
		return count.toLocaleString() + (count === 1 ? ' watch' : ' watches') + (viewingSaved.value ? ' saved' : ' imported')
	})
	const pendingFile = shallowRef<File>()
	const importError = ref('')
	const films = ref<Record<string, Record<string, number>>>({})
	const prompt = 'Enter a username or choose your Letterboxd ZIP.'
	const statusMessage = ref(prompt)
	const statusType = ref('') // 'error', 'info', or empty
	const invalidUsername = ref(false)
	const notice = computed(() => {
		if (rss.value) {
			return 'Only recent watches from Letterboxd’s RSS feed are available.'
		}
		if (!partial.value) {
			return ''
		}
		return coverage.value ? 'Loaded ' + coverage.value + ' diary entries from Letterboxd.'
			: 'Only part of this diary was available.'
	})
	const summary = computed(() => {
		const total = Object.values(films.value[year.value] ?? {}).reduce((sum, count) => sum + count, 0)
		return filmCount(total, partial.value) + ' in ' + year.value + (partial.value ? ' (partial)' : '')
	})
	const spoken = ref('')
	const announcement = computed(() => {
		if (pendingFile.value) {
			return 'Reading diary…'
		}
		if (statusMessage.value) {
			return statusType.value === 'info' ? statusMessage.value : ''
		}
		return [imported.value, summary.value, notice.value].filter(Boolean).join('. ')
	})
	// Group rapid status changes so a short loading message cannot swallow the result.
	watch([announcement, pendingFile], ([message, file], previous, onCleanup) => {
		spoken.value = ''
		const finishedImport = previous?.[1] && !file
		// A new import error has its own alert. Keep the previous graph quiet.
		if (!message || (finishedImport && importError.value)) {
			return
		}
		const timer = window.setTimeout(() => {
			// On narrow screens import moves focus to the heading, which reads the year itself.
			spoken.value = finishedImport && document.activeElement?.id === 'results' ? imported.value : message
		}, 250)
		onCleanup(() => window.clearTimeout(timer))
	}, { immediate: true })

	let activeLookup: AbortController | undefined
	async function selectYear(selected: number) {
		if (!Object.keys(films.value).length) {
			year.value = selected
			return
		}
		activeLookup?.abort()
		year.value = selected
		statusMessage.value = ''
		partial.value = rss.value || partialYears.has(selected)
		if (films.value[selected] || !diaryYears.has(selected)) {
			return
		}

		// A partial diary still lists the years that can be requested individually.
		activeLookup = new AbortController()
		const { signal } = activeLookup
		statusMessage.value = 'Loading ' + selected + '…'
		statusType.value = 'info'
		try {
			const query = new URLSearchParams({ user: user.username, year: String(selected) })
			const response = await fetch('/api?' + query, { signal })
			const result = await response.json()
			if (signal.aborted) {
				return
			}
			if (!response.ok || !result.data?.[selected]) {
				throw new Error()
			}
			if (result.partial) {
				partialYears.add(selected)
			}
			partial.value = !!result.partial
			films.value[selected] = result.data[selected]
			statusMessage.value = ''
		} catch {
			if (signal.aborted) {
				return
			}
			statusMessage.value = 'Letterboxd didn’t return this year. Import your Letterboxd ZIP to see it.'
			statusType.value = 'error'
		}
	}

	let navigated = false
	function resetGraph(username: string) {
		navigated = true
		leaveDiary()
		activeLookup?.abort()
		pendingFile.value = undefined
		importError.value = ''
		invalidUsername.value = false
		user.username = usernameFromInput(username)
		films.value = {}
		partial.value = false
		rss.value = false
		coverage.value = ''
		diaryYears.clear()
		partialYears.clear()
		localDiary.value = false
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
			if (pendingFile.value !== file) {
				return
			}
			const data = await diary.readExport(file)
			if (pendingFile.value !== file) {
				return
			}
			suggestion.value = exportUsername(file.name) || user.username || saved.value?.username || ''
			resetGraph('')
			importNumber.value++
			localDiary.value = true
			showGraph(data)
			// On phones the graph is above the picker.
			if (small.value) {
				await nextTick()
				document.getElementById('results')?.focus({ preventScroll: true })
				window.scrollTo(0, 0)
			}
		} catch (error) {
			if (pendingFile.value !== file) {
				return
			}
			pendingFile.value = undefined
			importError.value = diary && error instanceof diary.ImportError
				? error.message
				: 'Couldn’t read your file. Try the Letterboxd ZIP or diary.csv.'
		}
	}

	async function updateGraph(username: string) {
		resetGraph(username)
		if (!user.username) {
			invalidUsername.value = !!username.trim()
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
			if (signal.aborted) {
				return
			}
			if (!res.ok) {
				invalidUsername.value = res.status === 400 || res.status === 404
				throw new Error(json.error)
			}
			partial.value = !!json.partial
			rss.value = json.source === 'rss'
			if (json.partial) {
				if (json.total > json.loaded) {
					coverage.value = json.loaded + ' of ' + json.total
				}
				for (const key of Object.keys(json.data)) {
					partialYears.add(Number(key))
				}
				for (const choice of json.years ?? []) {
					diaryYears.add(choice)
				}
			}
			showGraph(json.data)
		} catch (error) {
			if (signal.aborted) {
				return
			}
			statusMessage.value = error instanceof Error ? error.message : 'Diary lookup failed'
			statusType.value = 'error'
		}
	}

	async function refreshDiary(username: string) {
		const selected = year.value
		const data = await checkFeed(username, films.value)
		if (!data) {
			return
		}
		// Don't interrupt someone browsing an older year during a background check.
		const keepYear = year.value !== selected || selected !== Math.max(...Object.keys(films.value).map(Number))
		const current = year.value
		showGraph(data)
		if (keepYear && current >= lowestYear.value) {
			year.value = current
		}
	}

	function openSaved(focusResults = false) {
		if (!saved.value) {
			return
		}
		resetGraph('')
		importNumber.value++
		localDiary.value = true
		viewingSaved.value = true
		showGraph(saved.value.data)
		if (focusResults) {
			nextTick(() => document.getElementById('results')?.focus())
		}
		refreshDiary(saved.value.username)
	}

	async function clearDiary() {
		if (viewingSaved.value && !await forgetDiary()) {
			return
		}
		updateGraph('')
		await nextTick()
		document.getElementById('username')?.focus()
	}

	function onVisibilityChange() {
		if (!document.hidden && viewingSaved.value && saved.value && Date.now() - saved.value.checkedAt >= 300000) {
			refreshDiary(saved.value.username)
		}
	}

	const initialUser = new URLSearchParams(window.location.search).get('u')
	if (initialUser) {
		updateGraph(initialUser)
	}
	onMounted(async () => {
		document.addEventListener('visibilitychange', onVisibilityChange)
		await loadSaved()
		if (!navigated && !pendingFile.value && saved.value) {
			openSaved()
		}
	})
	onUnmounted(() => {
		document.removeEventListener('visibilitychange', onVisibilityChange)
		leaveDiary()
	})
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

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		margin: -1px;
	}

	:focus-visible {
		outline: 3px solid #78d6ff;
		outline-offset: 4px;
	}

	::selection
	{
		background: var(--accent-5);
		color: var(--dark);
		text-shadow: none;
	}

	.restore {
		margin: 0 var(--space) 18px;
		padding: 0;
		align-self: flex-start;
		color: var(--accent-5);
		background: none;
		border: 0;
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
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

	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		:root { --space: clamp(16px, 5vw, 28px); color-scheme: dark; }
		#app {
			min-height: 100svh;
			padding-top: calc(var(--space) + env(safe-area-inset-top));
			padding-bottom: env(safe-area-inset-bottom);
			overflow-wrap: anywhere;
		}
		.notice { margin-bottom: 12px; line-height: 1.4; }
		.restore { min-height: 44px; text-align: left; margin-bottom: 8px; }
		html:has(dialog[open]) { overflow: hidden; }
	}
</style>
