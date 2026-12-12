import { del, get, update } from 'idb-keyval'
import { ref, shallowRef, toRaw } from 'vue'
import { syncDiary, SyncError, type Counts, type SavedDiary } from './sync'
import { usernameFromInput } from './username'

const key = 'film-frequency:diary:v1'

export function useSavedDiary() {
	const saved = shallowRef<SavedDiary>()
	const viewingSaved = ref(false)
	const checking = ref(false)
	const syncError = ref('')
	let request: AbortController | undefined

	async function loadSaved() {
		try {
			saved.value = await get<SavedDiary>(key)
		} catch {
			// Storage can be unavailable in private browsing. Plain import still works.
		}
	}

	function leaveDiary() {
		request?.abort()
		viewingSaved.value = false
		checking.value = false
		syncError.value = ''
	}

	async function checkFeed(input: string, counts: Counts) {
		if (checking.value) {
			return
		}
		const username = usernameFromInput(input).toLowerCase()
		if (!username) {
			syncError.value = 'Enter your Letterboxd username to turn on updates.'
			return
		}
		const previous = viewingSaved.value ? saved.value : undefined
		const revision = saved.value?.checkedAt
		checking.value = true
		syncError.value = ''
		request = new AbortController()
		const { signal } = request
		let saving = false
		try {
			const res = await fetch('/api?' + new URLSearchParams({ user: username, feed: '1' }), { signal })
			if (res.status === 404) {
				throw new SyncError('No public feed found. Check the Letterboxd username.')
			}
			if (!res.ok) {
				throw new Error()
			}
			const { entries } = await res.json()
			if (signal.aborted) {
				return
			}
			const data = syncDiary(toRaw(counts), entries, previous?.entries)
			const next: SavedDiary = { username, data, entries, checkedAt: Date.now() }
			saving = true
			await update<SavedDiary>(key, current => {
				// A delayed refresh must never resurrect a diary cleared in another tab.
				if (signal.aborted || current?.checkedAt !== revision) {
					throw new SyncError('The saved diary changed in another tab. Reload to see it.')
				}
				return next
			})
			if (signal.aborted) {
				return
			}
			saved.value = next
			viewingSaved.value = true
			return data
		} catch (error) {
			if (signal.aborted) {
				return
			}
			syncError.value = error instanceof SyncError ? error.message
				: saving ? 'Couldn’t save this diary. Check your browser’s storage settings.'
				: 'Letterboxd’s feed is unavailable. Your graph is unchanged. Try again later.'
		} finally {
			if (!signal.aborted) {
				checking.value = false
			}
		}
	}

	async function forgetDiary() {
		request?.abort()
		checking.value = false
		try {
			await del(key)
			saved.value = undefined
			return true
		} catch {
			syncError.value = 'Couldn’t clear this diary. Try clearing site data in your browser.'
			return false
		}
	}

	return { saved, viewingSaved, checking, syncError, loadSaved, leaveDiary, checkFeed, forgetDiary }
}
