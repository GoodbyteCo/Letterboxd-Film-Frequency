const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../api')

async function request(user = 'sam', year, method = 'GET', headers = {}) {
	const res = {
		setHeader() {},
		end(body) { this.body = JSON.parse(body) }
	}
	await handler({ method, headers, url: '/api?user=' + user + (year ? '&year=' + year : '') }, res)
	return res
}

function row(date) {
	const link = '<a href="/sam/films/diary/for/' + date + '/">Day</a>'
	return '<tr class="diary-entry-row"><td>' + link + link + '</td></tr>'
}

test('counts each viewing once across pages and years', async t => {
	const pages = [
		'<table>' + row('2025/01/02') + '</table><div class="paginate-nextprev"><a class="next" href="/sam/films/diary/page/2/">Next</a></div>',
		'<table>' + row('2025/01/02') + row('2024/12/31') + '</table>'
	]
	const fetch = t.mock.method(global, 'fetch', async () => new Response(pages.shift()))
	const res = await request()
	assert.equal(res.statusCode, 200)
	assert.deepEqual(res.body, { data: { 2025: { '1/2': 2 }, 2024: { '12/31': 1 } } })
	assert.equal(fetch.mock.calls[1].arguments[0].href, 'https://letterboxd.com/sam/films/diary/page/2/')
})

test('rejects invalid usernames before fetching', async t => {
	const fetch = t.mock.method(global, 'fetch', async () => {})
	assert.equal((await request('../')).statusCode, 400)
	assert.equal(fetch.mock.callCount(), 0)
})

for (const [status, expected] of [[404, 404], [429, 502], [200, 502]]) {
	test('handles upstream ' + status + ' without diary markup', async t => {
		t.mock.method(global, 'fetch', async () => new Response('<html></html>', { status }))
		assert.equal((await request()).statusCode, expected)
	})
}

test('follows current diary links and counts leap-day rewatches', async t => {
	const entry = '<tr class="diary-entry-row"><td><a class="daydate" href="/sam/diary/films/for/2024/02/29/">29</a></td></tr>'
	const pages = [
		'<table>' + entry + '</table><div class="paginate-nextprev"><a class="next" href="/sam/diary/films/page/2/">Older</a></div>',
		'<table>' + entry + '</table>'
	]
	const fetch = t.mock.method(global, 'fetch', async () => new Response(pages.shift()))
	assert.deepEqual((await request()).body.data, { 2024: { '2/29': 2 } })
	assert.equal(fetch.mock.calls[0].arguments[0].pathname, '/sam/diary/')
	assert.equal(fetch.mock.calls[1].arguments[0].pathname, '/sam/diary/films/page/2/')
})

test('rejects pagination to a different diary', async t => {
	const fetch = t.mock.method(global, 'fetch', async () =>
		new Response('<table>' + row('2025/01/02') + '</table><a rel="next" href="/other/diary/films/page/2/">Older</a>'))
	assert.equal((await request()).statusCode, 502)
	assert.equal(fetch.mock.callCount(), 1)
})

test('labels the RSS fallback and counts watches by watched date only', async t => {
	const feed = `<rss xmlns:letterboxd="https://letterboxd.com"><channel>
		<item><pubDate>2025-01-01</pubDate><letterboxd:watchedDate>2024-12-31</letterboxd:watchedDate></item>
		<item><letterboxd:watchedDate>2024-12-31</letterboxd:watchedDate></item>
		<item><title>List</title></item>
	</channel></rss>`
	t.mock.method(global, 'fetch', async url => url.pathname === '/sam/rss/'
		? new Response(feed)
		: new Response('', { status: 403 }))
	assert.deepEqual((await request()).body, { data: { 2024: { '12/31': 2 } }, partial: true, source: 'rss' })
})

test('reads numbered diary pages without an Older link and skips non-film rows', async t => {
	const first = row('2026/01/02').replace('<tr ', '<tr data-production-uid="film:1" data-viewing-id="100" ')
	const tv = row('2026/01/01').replace('<tr ', '<tr data-production-uid="episode:1" ')
	const pages = [
		'<table>' + first + tv + '</table><li class="paginate-page"><a href="/sam/diary/page/2/">2</a></li>',
		'<table>' + row('2025/12/31') + '</table><li class="paginate-current">2</li>'
	]
	const fetch = t.mock.method(global, 'fetch', async () => new Response(pages.shift()))
	assert.deepEqual((await request()).body, { data: { 2026: { '1/2': 1 }, 2025: { '12/31': 1 } } })
	assert.equal(fetch.mock.callCount(), 2)
})

test('rejects repeated pages instead of reporting duplicate watches', async t => {
	const entry = row('2026/01/02').replace('<tr ', '<tr data-viewing-id="100" ')
	t.mock.method(global, 'fetch', async () =>
		new Response('<table>' + entry + '</table><a rel="next" href="/sam/diary/page/2/">Older</a>'))
	assert.equal((await request()).statusCode, 502)
})

test('keeps scraped viewings and year choices if a later page is unavailable', async t => {
	const html = '<ul class="smenu-menu"><li><a href="/sam/diary/films/for/2023/">2023</a></li></ul>'
		+ '<table>' + row('2026/01/02') + '</table><a rel="next" href="/sam/diary/films/page/2/">Older</a>'
	const fetch = t.mock.method(global, 'fetch', async url =>
		url.pathname === '/sam/diary/' ? new Response(html) : new Response('', { status: 403 }))
	assert.deepEqual((await request()).body, { data: { 2026: { '1/2': 1 } }, partial: true, years: [2023], loaded: 1 })
	assert.equal(fetch.mock.callCount(), 2)
})

test('the year filter stays within the selected year across pages', async t => {
	const pages = [
		'<table>' + row('2023/12/31') + '</table><a rel="next" href="/sam/diary/films/for/2023/page/2/">Older</a>',
		'<table>' + row('2023/02/01') + '</table>'
	]
	const fetch = t.mock.method(global, 'fetch', async () => new Response(pages.shift()))
	assert.equal((await request('sam', '../')).statusCode, 400)
	assert.deepEqual((await request('sam', '2023')).body, { data: { 2023: { '12/31': 1, '2/1': 1 } } })
	assert.equal(fetch.mock.calls[0].arguments[0].pathname, '/sam/diary/films/for/2023/')
	assert.equal(fetch.mock.callCount(), 2)
})

test('flags incomplete coverage when the public heading reports more films', async t => {
	const html = '<h1 class="section-heading"><span title="1,234&nbsp;films">Diary</span></h1>'
		+ '<table>' + row('2026/01/01') + '</table>'
	t.mock.method(global, 'fetch', async () => new Response(html))
	const { body } = await request()
	assert.equal(body.partial, true)
	assert.equal(body.total, 1234)
	assert.equal(body.loaded, 1)
})

test('a blocked year never substitutes recent RSS entries', async t => {
	const fetch = t.mock.method(global, 'fetch', async () => new Response('', { status: 403 }))
	assert.equal((await request('sam', '2024')).statusCode, 403)
	assert.equal(fetch.mock.callCount(), 1)
})

function rss(items, account = 'sam') {
	return '<rss xmlns:letterboxd="https://letterboxd.com"><channel><link>https://letterboxd.com/' + account + '/</link>'
		+ items.map(([guid, date]) => '<item><guid>' + guid + '</guid><title>Title</title>'
			+ (date ? '<letterboxd:watchedDate>' + date + '</letterboxd:watchedDate>' : '') + '</item>').join('')
		+ '</channel></rss>'
}

test('sync requests only the public RSS feed and returns dated viewing IDs in publication order', async t => {
	const fetch = t.mock.method(global, 'fetch', async () => new Response(rss([
		['letterboxd-review-3', '2026-12-01'], ['letterboxd-list-999'], ['letterboxd-watch-2', '2026-12-05']
	])))
	const res = await request('Sam&feed=1')
	assert.equal(res.statusCode, 200)
	assert.equal(fetch.mock.callCount(), 1)
	assert.equal(fetch.mock.calls[0].arguments[0].pathname, '/Sam/rss/')
	assert.deepEqual(res.body, { entries: [{ id: '3', date: '2026-12-01' }, { id: '2', date: '2026-12-05' }] })
})

test('sync rejects inconsistent requests, wrong profiles, ambiguous IDs and invalid dates', async t => {
	const entry = ['letterboxd-watch-1', '2026-01-01']
	const pages = [rss([entry], 'other'), rss([entry, entry]), rss([['unknown', '2026-01-01']]),
		rss([['letterboxd-review-2', '2026-02-30']]), '<html>Challenge</html>']
	const fetch = t.mock.method(global, 'fetch', async () => new Response(pages.shift()))
	assert.equal((await request('sam&feed=1', '2026')).statusCode, 400)
	assert.equal((await request('sam&feed=2')).statusCode, 400)
	assert.equal(fetch.mock.callCount(), 0)
	while (pages.length) {
		assert.equal((await request('sam&feed=1')).statusCode, 502)
	}
})

test('rejects uploads and request bodies before looking up a diary', async t => {
	const fetch = t.mock.method(global, 'fetch', async () => {})
	assert.equal((await request('sam', null, 'POST', { 'content-type': 'multipart/form-data' })).statusCode, 405)
	assert.equal((await request('sam', null, 'GET', { 'content-length': '5' })).statusCode, 400)
	assert.equal((await request('sam', null, 'GET', { 'transfer-encoding': 'chunked' })).statusCode, 400)
	assert.equal(fetch.mock.callCount(), 0)
})
