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
	]) {
		assert.deepEqual(await readExport(file), expected)
	}
})

test('uses the main Letterboxd diary and ignores deleted and orphaned entries', async () => {
	const extras = {
		'deleted/diary.csv': strToU8('Date,Name,Watched Date\n'),
		'orphaned/diary.csv': strToU8('Watched Date\n2023-01-01\n')
	}
	for (const file of [
		archive({ 'diary.csv': diary, ...extras }),
		archive({ ...extras, 'backup/diary.csv': diary, 'diary.csv': diary }),
		archive({ ...extras, 'letterboxd-export/diary.csv': diary })
	]) {
		assert.deepEqual(await readExport(file), { 2024: { '2/29': 2 } })
	}

	for (const name of ['deleted/diary.csv', 'ORPHANED/diary.csv']) {
		await assert.rejects(readExport(archive({ [name]: diary })), /No diary.csv/)
	}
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

test('rejects malformed text and ambiguous CSVs through both import paths', async () => {
	for (const bytes of [
		strToU8('Watched Date,Watched Date\n2024-02-29,2024-02-28'),
		strToU8('Watched Date,Name\n2024-02-29,A\0B'),
		strToU8('Watched Date\n2024-02-29\n2023-02-29'),
		strToU8('Watched Date,Name\n2024-02-29,A,extra'),
		strToU8('Watched Date,Name\n2024-02-29,' + 'a'.repeat(65536)),
		Buffer.concat([Buffer.from('Watched Date,Name\n2024-02-29,'), Buffer.from([0xff])])
	]) {
		await assert.rejects(readExport(new File([bytes], 'diary.csv')), /No usable watch dates/)
		await assert.rejects(readExport(archive({ 'diary.csv': bytes })), /No usable watch dates/)
	}
})

test('keeps only dates and counts from untrusted CSV fields', () => {
	const csv = 'Name,Watched Date,Tags\n"<script>alert(1)</script>",2024-02-29,=1+1'
	assert.deepEqual(parseDiary(csv), { 2024: { '2/29': 1 } })
})

test('rejects unsafe archive paths and extra data after a ZIP', async () => {
	for (const path of ['../diary.csv', 'C:/diary.csv', '/diary.csv']) {
		await assert.rejects(readExport(archive({ 'diary.csv': diary, [path]: diary })), /open this ZIP/)
	}
	const file = new File([archive({ 'diary.csv': diary }), 'other data'], 'export.zip')
	await assert.rejects(readExport(file), /open this ZIP/)
})

test('rejects a changed ZIP payload even when the CSV still parses', async () => {
	const bytes = Buffer.from(zipSync({ 'diary.csv': diary }, { level: 0 }))
	const offset = bytes.indexOf('2024-02-29')
	assert.ok(offset > 0)
	bytes[offset + 9] = '8'.charCodeAt(0)
	await assert.rejects(readExport(new File([bytes], 'export.zip')), /open this ZIP/)
})

test('rejects a ZIP that understates the output size in both headers', async () => {
	const bytes = Buffer.from(zipSync({ 'diary.csv': diary }))
	const directory = bytes.indexOf(Buffer.from('PK\x01\x02'))
	assert.ok(directory > 0)
	bytes.writeUInt32LE(1, 22)
	bytes.writeUInt32LE(1, directory + 24)
	await assert.rejects(readExport(new File([bytes], 'export.zip')), /open this ZIP/)
})
