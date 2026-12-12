const { load } = require('cheerio')
const origin = 'https://letterboxd.com'

async function readDiary(user) {
	const base = new URL('/' + user + '/diary/films/', origin)
	const signal = AbortSignal.timeout(50000)
	const data = {}
	let url = base
	const visited = new Set()
	while (url) {
		if (visited.has(url.pathname)) throw new Error('Repeated diary page')
		visited.add(url.pathname)
		const response = await fetch(url, {
			signal,
			headers: { Accept: 'text/html', 'User-Agent': 'FilmFrequency (+https://filmfrequency.com)' }
		})
		if (url === base && response.status === 404) return null
		if (!response.ok) throw new Error('Letterboxd returned ' + response.status)

		const $ = load(await response.text())
		const rows = $('tr.diary-entry-row, #diary-table tbody tr, table.diary-table tbody tr')
		if (!rows.length) {
			if (url === base && $('.empty-text, .no-results').length) return null
			throw new Error('Unrecognized diary page')
		}

		// Count rows rather than links. A row can link to the same date twice.
		for (const row of rows) {
			const date = $(row).find('a[href*="/for/"]').toArray()
				.map(a => $(a).attr('href').match(/\/for\/(\d{4})\/(\d{1,2})\/(\d{1,2})(?:[/?#]|$)/))
				.find(Boolean)
			if (!date) throw new Error('Missing diary date')
			const [, year, month, day] = date
			const counts = data[year] ??= {}
			const key = Number(month) + '/' + Number(day)
			counts[key] = (counts[key] ?? 0) + 1
		}

		const next = $('.paginate-nextprev a.next, a[rel="next"]').attr('href')
		if (!next) break
		url = new URL(next, url)
		if (url.origin !== origin || !new RegExp('^/' + user + '/(diary/films|films/diary)/page/[0-9]+/?$', 'i').test(url.pathname)) {
			throw new Error('Unexpected diary pagination')
		}
	}
	return data
}

module.exports = async function handler(req, res) {
	const user = new URL(req.url, origin).searchParams.get('user')
	res.setHeader('Content-Type', 'application/json')
	res.setHeader('Access-Control-Allow-Origin', '*')
	function send(status, body) {
		res.statusCode = status
		res.end(JSON.stringify(body))
	}
	if (!user || !/^[\w-]+$/.test(user)) return send(400, { error: 'Invalid username' })
	try {
		const data = await readDiary(user)
		if (!data) return send(404, { error: 'User or diary not found' })
		send(200, { data })
	} catch (error) {
		console.error('Diary lookup failed:', error.message)
		send(502, { error: 'Could not read Letterboxd diary' })
	}
}
