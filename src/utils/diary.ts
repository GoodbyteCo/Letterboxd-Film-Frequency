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
