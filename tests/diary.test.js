const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../api')

async function request(user = 'sam') {
	const res = {
		setHeader() {},
		end(body) { this.body = JSON.parse(body) }
	}
	await handler({ url: '/api?user=' + user }, res)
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
	assert.equal(fetch.mock.calls[0].arguments[0].pathname, '/sam/diary/films/')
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
	assert.deepEqual((await request()).body, { data: { 2024: { '12/31': 2 } }, partial: true })
})
