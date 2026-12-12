import { parse } from 'csv-parse/browser/esm/sync'

export function parseDiary(csv: string) {
	const [headers, ...rows] = parse(csv, { bom: true, skip_empty_lines: true })
	const index = headers?.indexOf('Watched Date') ?? -1
	if (index < 0 || !rows.length) throw new Error('Missing diary entries')

	const data: Record<string, Record<string, number>> = {}
	for (const row of rows) {
		const value = row[index]
		if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))
			|| new Date(value).toISOString().slice(0, 10) !== value) {
			throw new Error('Invalid watch date')
		}
		const [year, month, day] = value.split('-')
		const counts = data[year] ??= {}
		const key = Number(month) + '/' + Number(day)
		counts[key] = (counts[key] ?? 0) + 1
	}
	return data
}

const maxDiarySize = 16 * 1024 * 1024
const maxArchiveSize = 100 * 1024 * 1024

export class ImportError extends Error {}

export async function readExport(file: File) {
	let csv: string
	if (/\.zip$/i.test(file.name)) {
		if (file.size > maxArchiveSize) throw new ImportError('This ZIP is over 100 MB. Unzip it and choose diary.csv instead.')
		const { unzipSync } = await import('fflate')
		const bytes = new Uint8Array(await file.arrayBuffer())
		let found = false
		try {
			const files = unzipSync(bytes, {
				filter({ name, originalSize, size }) {
					// Skip reviews, profile data and custom lists, including lists/diary.csv.
					if (!/^(?:[^/\\]+\/)?diary\.csv$/i.test(name) || /^(?:lists|__MACOSX|\.{1,2})\//i.test(name)) return false
					if (found) throw new ImportError('This ZIP has several diaries. Choose a single diary.csv instead.')
					if (originalSize > maxDiarySize || size > maxDiarySize) throw new ImportError('The diary exceeds the 16 MB limit.')
					found = true
					return true
				}
			})
			if (!found) throw new ImportError('No diary.csv found. Choose the original Letterboxd ZIP or diary.csv.')
			csv = new TextDecoder().decode(Object.values(files)[0])
		} catch (error) {
			if (error instanceof ImportError) throw error
			throw new ImportError('Couldn’t open this ZIP. Download it again or choose diary.csv.')
		}
	} else if (/\.csv$/i.test(file.name)) {
		if (file.size > maxDiarySize) throw new ImportError('The diary exceeds the 16 MB limit.')
		csv = await file.text()
	} else {
		throw new ImportError('Choose the Letterboxd ZIP or diary.csv.')
	}

	try {
		return parseDiary(csv)
	} catch {
		throw new ImportError('No usable watch dates found. Choose diary.csv from your Letterboxd export.')
	}
}
