import { parse } from 'csv-parse/browser/esm/sync'
import type { FileEntry } from '@zip.js/zip.js'

const maxDiarySize = 16 * 1024 * 1024
const maxArchiveSize = 100 * 1024 * 1024
const maxArchiveEntries = 10000
const maxRows = 250000
const maxColumns = 32
const diaryTooLarge = 'The diary exceeds the 16 MB limit.'

export class ImportError extends Error {}

export function parseDiary(csv: string) {
	if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(csv)) {
		throw new Error('Unexpected control characters')
	}

	const data: Record<string, Record<string, number>> = {}
	let index = -1
	let watches = 0
	// Discard each record after counting it. Titles, tags and other free text
	// should never reach the UI, storage or network.
	parse(csv, {
		bom: true,
		skip_empty_lines: true,
		max_record_size: 64 * 1024,
		cast(value, context) {
			// Empty fields don't count toward csv-parse's record size limit.
			if (context.index >= maxColumns) {
				throw new Error('Too many fields')
			}
			return value
		},
		on_record(row: string[]) {
			if (index < 0) {
				const headers = row.map(header => header.trim())
				index = headers.indexOf('Watched Date')
				if (index < 0 || headers.includes('') || new Set(headers).size !== headers.length) {
					throw new Error('Invalid diary header')
				}
				return null
			}
			const value = row[index]
			if (++watches > maxRows || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))
				|| new Date(value).toISOString().slice(0, 10) !== value) {
				throw new Error('Invalid diary entry')
			}
			const [year, month, day] = value.split('-')
			const counts = data[year] ??= {}
			const key = Number(month) + '/' + Number(day)
			counts[key] = (counts[key] ?? 0) + 1
			return null
		}
	})
	if (!watches) {
		throw new Error('Missing diary entries')
	}
	return data
}

async function extractDiary(file: File) {
	const { BlobReader, ZipReader, Uint8ArrayWriter } = await import('@zip.js/zip.js')
	const reader = new ZipReader(new BlobReader(file), { strictness: 'strict', checkCrc32: true })
	try {
		// Inspect paths first so ZIP ordering never decides which diary to unpack.
		const root: FileEntry[] = []
		const wrapped: FileEntry[] = []
		let count = 0
		for await (const entry of reader.getEntriesGenerator()) {
			if (++count > maxArchiveEntries) {
				throw new ImportError('Too many files in this ZIP. Choose diary.csv instead.')
			}
			if (entry.directory) {
				continue
			}
			const name = entry.filename
			if (/^diary\.csv$/i.test(name)) {
				root.push(entry)
			} else if (/^[^/\\]+\/diary\.csv$/i.test(name)
				&& !/^(?:deleted|orphaned|lists|__MACOSX)\//i.test(name)) {
				wrapped.push(entry)
			}
		}
		const candidates = root.length ? root : wrapped
		if (!candidates.length) {
			throw new ImportError('No diary.csv found. Choose the original Letterboxd ZIP or diary.csv.')
		}
		if (candidates.length > 1) {
			throw new ImportError('This ZIP has several diaries. Choose a single diary.csv instead.')
		}
		const [diary] = candidates
		if (diary.encrypted || diary.symlink) {
			throw new ImportError('Choose a regular, unencrypted diary.csv.')
		}
		if (diary.uncompressedSize > maxDiarySize || diary.compressedSize > maxDiarySize) {
			throw new ImportError(diaryTooLarge)
		}
		// zip.js stops inflation at the declared output size and verifies the CRC.
		const bytes = await diary.getData(new Uint8ArrayWriter())
		if (bytes.length !== diary.uncompressedSize) {
			throw new Error('Incomplete diary')
		}
		return bytes
	} catch (error) {
		if (error instanceof ImportError) {
			throw error
		}
		throw new ImportError('Couldn’t open this ZIP. Download it again or choose diary.csv.')
	} finally {
		await reader.close()
	}
}

export async function readExport(file: File) {
	let bytes: Uint8Array
	if (/\.zip$/i.test(file.name)) {
		if (file.size > maxArchiveSize) {
			throw new ImportError('This ZIP is over 100 MB. Unzip it and choose diary.csv instead.')
		}
		bytes = await extractDiary(file)
	} else if (/\.csv$/i.test(file.name)) {
		if (file.size > maxDiarySize) {
			throw new ImportError(diaryTooLarge)
		}
		bytes = new Uint8Array(await file.arrayBuffer())
	} else {
		throw new ImportError('Choose the Letterboxd ZIP or diary.csv.')
	}

	try {
		return parseDiary(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
	} catch {
		throw new ImportError('No usable watch dates found. Choose diary.csv from your Letterboxd export.')
	}
}
