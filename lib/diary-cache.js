// This cache contains only public counts. An imported CSV never reaches the API.
async function cachedDiary(cache, user, year, read) {
	const profile = user.toLowerCase()
	const key = year ? profile + ':' + year : profile
	try {
		const full = await cache.get(profile)
		if (full && !year) {
			return { result: full, hit: true }
		}
		if (year && full && !full.partial && full.data[year]) {
			return { result: { data: { [year]: full.data[year] } }, hit: true }
		}
		if (year) {
			const filtered = await cache.get(key)
			if (filtered) {
				return { result: filtered, hit: true }
			}
		}
	} catch {
		console.warn('Diary cache read unavailable')
	}

	const result = await read(user, year)
	if (result) {
		try {
			// Recheck partial results sooner. Back off briefly for denied years.
			const ttl = result.error ? 60 : result.partial ? 300 : 900
			await cache.set(key, result, { ttl, name: 'public-diary' })
		} catch {
			console.warn('Diary cache write unavailable')
		}
	}
	return { result, hit: false }
}

module.exports = { cachedDiary }
