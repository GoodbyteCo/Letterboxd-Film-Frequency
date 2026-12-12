const test = require('node:test')
const assert = require('node:assert/strict')
const { cachedDiary } = require('../lib/diary-cache')

function memoryCache() {
	const values = new Map()
	return {
		get: key => values.get(key)?.value,
		set: (key, value, options) => values.set(key, { value, ttl: options.ttl }),
		values
	}
}

test('full results cover year requests and are scoped to the normalized user', async () => {
	const cache = memoryCache()
	const full = { data: { 2024: { '2/29': 2 }, 2025: { '1/1': 1 } } }
	assert.equal((await cachedDiary(cache, 'Sam', null, () => full)).hit, false)
	assert.equal(cache.values.get('sam').ttl, 900)
	assert.deepEqual(await cachedDiary(cache, 'sam', null, assert.fail), { result: full, hit: true })
	assert.deepEqual(await cachedDiary(cache, 'SAM', '2024', assert.fail),
		{ result: { data: { 2024: { '2/29': 2 } } }, hit: true })
	assert.equal((await cachedDiary(cache, 'mira', null, () => null)).result, null)
	assert.equal(cache.values.has('mira'), false)
})

test('partial diaries stay partial and blocked years have independent short cooldowns', async () => {
	const cache = memoryCache()
	const partial = { data: { 2025: { '1/1': 1 } }, partial: true }
	const blocked = { error: 'Letterboxd declined access to this year' }
	await cachedDiary(cache, 'sam', null, () => partial)
	await cachedDiary(cache, 'sam', '2024', () => blocked)
	assert.equal(cache.values.get('sam').ttl, 300)
	assert.equal(cache.values.get('sam:2024').ttl, 60)
	assert.deepEqual(await cachedDiary(cache, 'sam', '2024', assert.fail), { result: blocked, hit: true })
	assert.deepEqual(await cachedDiary(cache, 'sam', null, assert.fail), { result: partial, hit: true })
})

test('cache outages do not lose data and upstream errors are never stored', async () => {
	const fail = () => { throw new Error('unavailable') }
	const data = { data: { 2024: { '2/29': 1 } } }
	const result = await cachedDiary({ get: fail, set: fail }, 'sam', null, () => data)
	assert.deepEqual(result, { result: data, hit: false })
	const cache = memoryCache()
	await assert.rejects(cachedDiary(cache, 'sam', null, fail), /unavailable/)
	assert.equal(cache.values.size, 0)
})
