const { load } = require('cheerio')
const { getCache } = require('@vercel/functions')
const { cachedDiary } = require('../lib/diary-cache')
const origin = 'https://letterboxd.com'

const userAgent = 'FilmFrequency (+https://filmfrequency.com)'

function countWatch(data, year, month, day) {
	const counts = data[year] ??= {}
	const key = Number(month) + '/' + Number(day)
	counts[key] = (counts[key] ?? 0) + 1
}

// Letterboxd publishes a limited feed even when the diary HTML is unavailable.
async function readFeed(user, signal, forSync = false) {
	const response = await fetch(new URL('/' + user + '/rss/', origin), {
		signal,
		headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': userAgent }
	})
	if (response.status === 404) {
		return null
	}
	if (!response.ok) {
		throw new Error('Letterboxd feed returned ' + response.status)
	}
	const $ = load(await response.text(), { xml: true })
	const data = {}
	const entries = []
	const seen = new Set()
	if (forSync) {
		const profile = $('channel > link').first().text().trim().toLowerCase()
		if (profile !== origin + '/' + user.toLowerCase() + '/') {
			throw new Error('Unexpected feed profile')
		}
	}
	for (const entry of $('channel > item')) {
		const date = $(entry).children('letterboxd\\:watchedDate').text()
		const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
		if (!date) {
			continue // Lists and undated reviews are not watches.
		}
		if (!match || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
			throw new Error('Invalid feed date')
		}
		if (forSync) {
			// Watching and reviewing the same entry can change the GUID prefix.
			const id = $(entry).children('guid').text().match(/^letterboxd-(?:watch|review)-(\d+)$/)?.[1]
			if (!id || seen.has(id)) {
				throw new Error('Missing or duplicate viewing ID')
			}
			seen.add(id)
			entries.push({ id, date })
		} else {
			countWatch(data, match[1], match[2], match[3])
		}
	}
	if (forSync) {
		return { entries }
	}
	if (!Object.keys(data).length) {
		throw new Error('No dated watches in feed')
	}
	return { data, partial: true, source: 'rss' }
}

// The public /diary/ tab links to /diary/films/page/2/ for older entries.
// Follow the site's own pagination, restricted to this user's next diary page.
function nextPage($, url, user, page, year) {
	const next = $('.paginate-nextprev a.next, a[rel="next"]').attr('href')
		?? $('.paginate-page a').filter((_, a) => Number($(a).text()) === page + 1).attr('href')
	if (!next) {
		return null
	}
	const link = new URL(next, url)
	const match = link.pathname.match(/^\/([\w-]+)\/(?:diary(?:\/films)?|films\/diary)\/(?:for\/(\d{4})\/)?page\/(\d+)\/?$/i)
	if (link.origin !== origin || !match || match[1].toLowerCase() !== user.toLowerCase()
		|| (match[2] ?? null) !== year || Number(match[3]) !== page + 1) {
		throw new Error('Unexpected diary pagination')
	}
	return new URL(link.pathname, origin)
}

async function readDiary(user, year) {
	let url = new URL('/' + user + '/diary/', origin)
	if (year) {
		url = new URL('films/for/' + year + '/', url)
	}
	const years = new Set()
	const signal = AbortSignal.timeout(50000)
	const data = {}
	const viewings = new Set()
	let total
	let loaded = 0
	let page = 1
	while (url) {
		const response = await fetch(url, {
			signal,
			headers: { Accept: 'text/html', 'User-Agent': userAgent }
		})
		if (page === 1 && response.status === 404) {
			return null
		}
		if (response.status === 403) {
			console.warn('Letterboxd diary unavailable', { page, status: response.status, mitigation: response.headers.get('cf-mitigated') })
			if (loaded) {
				return { data, partial: true, years: [...years], loaded, total }
			}
			if (year) {
				return { error: 'Letterboxd declined access to this year' }
			}
			return readFeed(user, signal)
		}
		if (!response.ok) {
			throw new Error('Letterboxd returned ' + response.status)
		}

		const $ = load(await response.text())
		if (page === 1 && !year) {
			const title = $('.section-heading span[title]').attr('title')
			const count = title?.match(/^([\d,]+)\s+films?$/i)
			if (count) {
				total = Number(count[1].replaceAll(',', ''))
			}
			for (const link of $('.smenu-menu a[href*="/for/"]')) {
				const match = $(link).attr('href').match(/\/for\/(\d{4})\/$/)
				if (match) {
					years.add(Number(match[1]))
				}
			}
		}
		const rows = $('tr.diary-entry-row, #diary-table tbody tr, table.diary-table tbody tr')
		if (!rows.length) {
			if (page === 1 && $('.empty-text, .no-results').length) {
				return null
			}
			throw new Error('Unrecognized diary page')
		}

		// Count rows rather than links. A row can link to the same date twice.
		const current = $('.paginate-current').first().text().trim()
		if (current && Number(current) !== page) {
			throw new Error('Wrong diary page')
		}
		for (const row of rows) {
			const id = $(row).attr('data-viewing-id')
			if (id && viewings.has(id)) {
				throw new Error('Repeated diary entry')
			}
			if (id) {
				viewings.add(id)
			}
			const production = $(row).attr('data-production-uid')
			if (production && !production.startsWith('film:')) {
				continue
			}
			const date = $(row).find('a[href*="/for/"]').toArray()
				.map(a => $(a).attr('href').match(/\/for\/(\d{4})\/(\d{1,2})\/(\d{1,2})(?:[/?#]|$)/))
				.find(Boolean)
			if (!date || (year && date[1] !== year)) {
				throw new Error('Unexpected diary date')
			}
			countWatch(data, date[1], date[2], date[3])
			loaded++
		}

		url = nextPage($, url, user, page, year)
		page++
	}
	if (!loaded) {
		return null
	}
	// A layout change can hide the next link. Never present a short count as complete.
	if (loaded < total) {
		return { data, partial: true, years: [...years], loaded, total }
	}
	return { data }
}

module.exports = async function handler(req, res) {
	const params = new URL(req.url, origin).searchParams
	const user = params.get('user')
	const year = params.get('year')
	const feed = params.get('feed')
	res.setHeader('Content-Type', 'application/json')
	res.setHeader('Access-Control-Allow-Origin', '*')
	function send(status, body) {
		res.statusCode = status
		res.end(JSON.stringify(body))
	}
	// Diary imports stay in the browser. This endpoint only serves lookups.
	if (req.method !== 'GET' && req.method !== 'HEAD') {
		res.setHeader('Allow', 'GET, HEAD')
		return send(405, { error: 'Only GET and HEAD are supported' })
	}
	if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) {
		return send(400, { error: 'Request bodies are not supported' })
	}
	if (!user || !/^[\w-]+$/.test(user)) {
		return send(400, { error: 'Invalid username' })
	}
	if (year !== null && !/^\d{4}$/.test(year)) {
		return send(400, { error: 'Invalid diary year' })
	}
	if (feed !== null && (feed !== '1' || year !== null)) {
		return send(400, { error: 'Invalid feed request' })
	}
	try {
		// Check the public feed directly. A cached diary cannot identify new entries.
		if (feed) {
			const result = await readFeed(user, AbortSignal.timeout(12000), true)
			if (!result) {
				return send(404, { error: 'Feed not found' })
			}
			res.setHeader('Cache-Control', 'no-store')
			return send(200, result)
		}
		const { result, hit } = process.env.VERCEL === '1'
			? await cachedDiary(getCache({ namespace: 'filmfrequency-public-v1' }), user, year, readDiary)
			: { result: await readDiary(user, year) }
		if (hit !== undefined) {
			res.setHeader('X-Diary-Cache', hit ? 'HIT' : 'MISS')
		}
		if (!result) {
			return send(404, { error: 'User or diary not found' })
		}
		if (result.error) {
			return send(403, result)
		}
		res.setHeader('Vercel-CDN-Cache-Control', 's-maxage=60')
		send(200, result)
	} catch (error) {
		console.error('Diary lookup failed:', error.message)
		send(502, { error: 'Could not read Letterboxd diary' })
	}
}
