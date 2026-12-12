const { load } = require('cheerio')
const origin = 'https://letterboxd.com'

const userAgent = 'FilmFrequency/1.0 (+https://filmfrequency.com)'

function countWatch(data, year, month, day) {
	const counts = data[year] ??= {}
	const key = Number(month) + '/' + Number(day)
	counts[key] = (counts[key] ?? 0) + 1
}

// Letterboxd publishes a limited feed even when the diary HTML is unavailable.
async function readFeed(user, signal) {
	const response = await fetch(new URL('/' + user + '/rss/', origin), {
		signal,
		headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': userAgent }
	})
	if (response.status === 404) return null
	if (!response.ok) throw new Error('Letterboxd feed returned ' + response.status)
	const $ = load(await response.text(), { xml: true })
	const data = {}
	for (const entry of $('channel > item')) {
		const date = $(entry).children('letterboxd\\:watchedDate').text()
		const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
		if (match) countWatch(data, match[1], match[2], match[3])
	}
	if (!Object.keys(data).length) throw new Error('No dated watches in feed')
	return { data, partial: true }
}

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
			headers: { Accept: 'text/html', 'User-Agent': userAgent }
		})
		if (url === base && response.status === 404) return null
		if (response.status === 403) {
			console.warn('Letterboxd diary unavailable', response.status, response.headers.get('cf-mitigated') || '')
			return readFeed(user, signal)
		}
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
			countWatch(data, date[1], date[2], date[3])
		}

		const next = $('.paginate-nextprev a.next, a[rel="next"]').attr('href')
		if (!next) break
		url = new URL(next, url)
		if (url.origin !== origin || !new RegExp('^/' + user + '/(diary/films|films/diary)/page/[0-9]+/?$', 'i').test(url.pathname)) {
			throw new Error('Unexpected diary pagination')
		}
	}
	return { data }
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
		const result = await readDiary(user)
		if (!result) return send(404, { error: 'User or diary not found' })
		res.setHeader('Vercel-CDN-Cache-Control', 's-maxage=300')
		send(200, result)
	} catch (error) {
		console.error('Diary lookup failed:', error.message)
		send(502, { error: 'Could not read Letterboxd diary' })
	}
}
