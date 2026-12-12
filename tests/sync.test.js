const { test } = require('node:test')
const assert = require('node:assert/strict')
const { syncDiary, exportUsername } = require('../src/utils/sync.ts')

const counts = { 2020: { '1/1': 5 }, 2026: { '12/1': 1, '12/5': 2 } }
const baseline = [
	{ id: '3', date: '2026-12-01' },
	{ id: '2', date: '2026-12-05' },
	{ id: '1', date: '2026-12-05' }
]

test('enabling updates verifies the whole feed, counting same-day rewatches without re-adding', () => {
	assert.deepEqual(syncDiary(counts, baseline), counts)
	assert.deepEqual(syncDiary(counts, baseline, baseline), counts)
	assert.throws(() => syncDiary(counts, []), /No recent watches/)
	assert.throws(() => syncDiary({ 2026: { '12/1': 1, '12/5': 1 } }, baseline), /don’t match/)
	assert.throws(() => syncDiary(counts, [{ id: '4', date: '2019-06-01' }]), /don’t match/)
})

test('new entries belong to their watch dates even when logged later, and sync is idempotent', () => {
	const entries = [{ id: '5', date: '2020-01-01' }, { id: '4', date: '2019-02-01' }, baseline[0]]
	const after = syncDiary(counts, entries, baseline)
	assert.deepEqual(after, { 2019: { '2/1': 1 }, 2020: { '1/1': 6 }, 2026: { '12/1': 1, '12/5': 2 } })
	assert.deepEqual(syncDiary(after, entries, entries), after)
	assert.equal(counts[2020]['1/1'], 5)
})

test('changes within the current feed move the watch while retaining older history', () => {
	const entries = [{ id: '3', date: '2024-02-29' }, ...baseline.slice(1)]
	assert.deepEqual(syncDiary(counts, entries, baseline), {
		2020: { '1/1': 5 }, 2024: { '2/29': 1 }, 2026: { '12/5': 2 }
	})
})

test('feed rollover without overlap, reordering or removal requires a new export', () => {
	for (const next of [
		[{ id: '4', date: '2024-02-29' }],
		[baseline[0], baseline[2]],
		[baseline[1], baseline[2], baseline[0]],
		[baseline[0], baseline[1]]
	]) {
		assert.throws(() => syncDiary(counts, next, baseline), /fresh ZIP/)
	}
})

test('suggests usernames only for timestamped Letterboxd archive filenames', () => {
	assert.equal(exportUsername('letterboxd-jo_ann-2-2026-11-02-18-30-utc.zip'), 'jo_ann-2')
	assert.equal(exportUsername('letterboxd-holopollock-2026-12-06.zip'), 'holopollock')
	for (const name of ['diary.csv', 'holiday.zip', 'letterboxd-user-export.zip']) {
		assert.equal(exportUsername(name), '')
	}
})
