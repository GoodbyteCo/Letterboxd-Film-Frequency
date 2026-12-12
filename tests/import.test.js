const test = require('node:test')
const assert = require('node:assert/strict')
const { parseDiary } = require('../src/utils/diary.ts')

test('reads watched dates from a Letterboxd diary export with quoted titles', () => {
	const csv = '\uFEFFDate,Name,Watched Date\r\n2025-01-01,"A, B",2024-02-29\r\n2025-01-02,C,2024-02-29\r\n'
	assert.deepEqual(parseDiary(csv), { 2024: { '2/29': 2 } })
})

test('rejects undated watched lists and invalid dates', () => {
	assert.throws(() => parseDiary('Date,Name\n2025-01-01,A'))
	assert.throws(() => parseDiary('Watched Date\n2025-02-29'))
})
