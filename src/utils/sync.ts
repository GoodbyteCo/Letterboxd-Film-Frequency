export type Counts = Record<string, Record<string, number>>
export type Viewing = { id: string, date: string }
export type SavedDiary = {
	username: string
	data: Counts
	entries: Viewing[]
	checkedAt: number
}

export class SyncError extends Error {}

function changeCount(data: Counts, date: string, change: 1 | -1) {
	const [year, month, day] = date.split('-')
	const days = data[year] ??= {}
	const key = Number(month) + '/' + Number(day)
	const count = (days[key] ?? 0) + change
	if (count < 0) {
		throw new SyncError('Check the username and import a fresh ZIP. The feed and diary don’t match.')
	}
	if (count) {
		days[key] = count
	} else {
		delete days[key]
	}
	if (!Object.keys(days).length) {
		delete data[year]
	}
}

// Feed order is publication order. Watched Date can go backwards even on a new entry.
export function syncDiary(data: Counts, entries: Viewing[], previous?: Viewing[]): Counts {
	if (!entries.length) {
		throw new SyncError('No recent watches found. Check the username or try again later.')
	}
	if (!previous) {
		// A fresh export already includes the recent feed. Check the overlap without
		// adding anything or silently combining a different user's diary with it.
		const available = structuredClone(data)
		for (const entry of entries) {
			changeCount(available, entry.date, -1)
		}
		return data
	}

	const known = new Set(previous.map(entry => entry.id))
	const start = entries.findIndex(entry => known.has(entry.id))
	const overlap = entries.slice(start)
	// If the feed rolled over, was reordered or lost an entry, don't guess which
	// viewings to count. The last known graph remains usable until re-import.
	if (start < 0 || overlap.some((entry, i) => entry.id !== previous[i]?.id)
		|| entries.length < previous.length) {
		throw new SyncError('The feed no longer lines up with your saved diary. Import a fresh ZIP to catch up.')
	}

	const updated = structuredClone(data)
	for (const [i, entry] of overlap.entries()) {
		if (entry.date === previous[i].date) {
			continue
		}
		changeCount(updated, previous[i].date, -1)
		changeCount(updated, entry.date, 1)
	}
	for (const entry of entries.slice(0, start)) {
		changeCount(updated, entry.date, 1)
	}
	return updated
}

export function exportUsername(filename: string) {
	// Standard archive names include the account and the export timestamp.
	return filename.match(/^letterboxd-([\w-]+?)-\d{4}-\d{2}-\d{2}(?:-[\w-]+)?\.zip$/i)?.[1] ?? ''
}
