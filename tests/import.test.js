const test = require('node:test')
const assert = require('node:assert/strict')
const { zipSync, strToU8 } = require('fflate')
const { parseDiary, readExport } = require('../src/utils/diary.ts')

test('reads watched dates from a Letterboxd diary export with quoted titles', () => {
	const csv = '\uFEFFDate,Name,Watched Date\r\n2025-01-01,"A, B",2024-02-29\r\n2025-01-02,C,2024-02-29\r\n'
	assert.deepEqual(parseDiary(csv), { 2024: { '2/29': 2 } })
})

test('rejects undated watched lists and invalid dates', () => {
	assert.throws(() => parseDiary('Date,Name\n2025-01-01,A'))
	assert.throws(() => parseDiary('Watched Date\n2025-02-29'))
})

const diary = strToU8('Date,Name,Watched Date\n2026-01-01,"A, B",2024-02-29\n2026-01-02,C,2024-02-29\n')
const archive = entries => new File([zipSync(entries)], 'letterboxd-export.zip')

test('ZIP and CSV imports use the same diary counts and ignore other files', async () => {
	const expected = { 2024: { '2/29': 2 } }
	for (const file of [
		new File([diary], 'diary.csv'),
		archive({ 'diary.csv': diary, 'watched.csv': diary, 'lists/diary.csv': diary, 'reviews.csv': diary }),
		archive({ 'letterboxd-export/DIARY.CSV': diary, '__MACOSX/diary.csv': diary })
	]) assert.deepEqual(await readExport(file), expected)
})

test('rejects malformed, missing and ambiguous diaries without reading unrelated lists', async () => {
	await assert.rejects(readExport(archive({ 'lists/diary.csv': diary })), /No diary.csv/)
	await assert.rejects(readExport(archive({ 'a/diary.csv': diary, 'b/diary.csv': diary })), /several diaries/)
	await assert.rejects(readExport(new File(['invalid'], 'bad.zip')), /open this ZIP/)
	await assert.rejects(readExport(new File(['Date,Name'], 'watched.csv')), /No usable watch dates/)
	await assert.rejects(readExport(new File(['invalid'], 'photo.png')), /Letterboxd ZIP/)
})

test('checks the uncompressed diary size before extracting the file', async () => {
	const zip = archive({ 'diary.csv': new Uint8Array(16 * 1024 * 1024 + 1) })
	await assert.rejects(readExport(zip), /16 MB/)
})
